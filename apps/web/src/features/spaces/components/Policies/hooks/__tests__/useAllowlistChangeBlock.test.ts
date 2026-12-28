import { faker } from '@faker-js/faker'
import type { Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import { fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import {
  asAllowlistChangeRow,
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockAllowlistCancel,
  mockAllowlistChangePending,
  mockExpiredRequestAllowlist,
  mockUnenforcedAllowlist,
  withChangeRoot,
} from '../../../../public/utils/allowlistPolicies'
import type { QueuedGuardTransaction } from '../../utils/queuedGuardTransactions'
import { useAllowlistChangeBlock, useAllowlistSetupBlock } from '../useAllowlistChangeBlock'
import { useQueuedGuardTransactions, type QueuedGuardTransactions } from '../useQueuedGuardTransactions'

jest.mock('../useQueuedGuardTransactions', () => ({ useQueuedGuardTransactions: jest.fn() }))

const SEPOLIA = '11155111'

const hash = () => faker.string.hexadecimal({ length: 64, casing: 'lower' })

const queuedTransaction = (overrides: Partial<QueuedGuardTransaction> = {}): QueuedGuardTransaction => ({
  safeTxHash: hash(),
  nonce: faker.number.int({ min: 1, max: 500 }),
  appliedRoots: [],
  setsGuard: false,
  ...overrides,
})

const IN_FORCE = mockActiveAllowlist()
const EXPIRED = asAllowlistChangeRow(IN_FORCE, withChangeRoot(mockExpiredRequestAllowlist('update')))
const IN_DELAY = asAllowlistChangeRow(IN_FORCE, withChangeRoot(mockAllowlistChangePending()))

const blockOf = (rowsBeside: Policy[], queue: QueuedGuardTransactions, allowlist = IN_FORCE) => {
  jest.mocked(useQueuedGuardTransactions).mockReturnValue(queue)
  return renderHook(() => useAllowlistChangeBlock([IN_FORCE, ...rowsBeside], allowlist)).result.current
}

describe('useAllowlistChangeBlock', () => {
  it('should, when nothing is queued and no change is listed, not block', () => {
    expect(blockOf([], { transactions: [] })).toBeUndefined()
  })

  it('should, when an expired change has nothing left in the queue, not block', () => {
    expect(blockOf([EXPIRED], { transactions: [] })).toBeUndefined()
  })

  it('should, when the apply of an expired change is queued, name the row of that change', () => {
    const apply = queuedTransaction({ appliedRoots: [EXPIRED.scheduledChange?.root ?? ''] })

    expect(blockOf([EXPIRED], { transactions: [apply] })).toEqual({ reason: 'queued', row: EXPIRED })
  })

  it('should, when the cancel of an expired change is queued, name the row of the cancel', () => {
    const cancel = mockAllowlistCancel(EXPIRED)
    const queued = queuedTransaction({ safeTxHash: cancel.safeTxHash })

    expect(blockOf([EXPIRED, cancel], { transactions: [queued] })).toEqual({ reason: 'queued', row: cancel })
  })

  it('should, when no row shows the queued transaction, block without a row', () => {
    expect(blockOf([], { transactions: [queuedTransaction()] })).toEqual({ reason: 'queued', row: undefined })
  })

  it('should, when the queued transaction sets a guard of the Safe, block for that reason', () => {
    expect(blockOf([], { transactions: [queuedTransaction({ setsGuard: true })] })).toEqual({
      reason: 'guard-queued',
      row: undefined,
    })
  })

  it('should, when a row shows a queued cancel before the queue is read, name that row already', () => {
    const cancel = mockAllowlistCancel(EXPIRED)

    expect(blockOf([EXPIRED, cancel], { transactions: [], unknown: 'loading' })).toEqual({
      reason: 'queued',
      row: cancel,
    })
  })

  it('should, when a requested change waits out the delay with nothing queued, block until it is done', () => {
    expect(blockOf([IN_DELAY], { transactions: [] })).toEqual({ reason: 'requested' })
  })

  it.each(['loading', 'failed'] as const)('should, while the answer of the queue is %s, block', (unknown) => {
    expect(blockOf([], { transactions: [], unknown })).toEqual({ reason: unknown })
  })

  it('should, when the allowlist is not enforced, not read the queue', () => {
    const unenforced = mockUnenforcedAllowlist()
    jest.mocked(useQueuedGuardTransactions).mockReturnValue({ transactions: [] })

    renderHook(() => useAllowlistChangeBlock([unenforced], unenforced))

    expect(useQueuedGuardTransactions).toHaveBeenLastCalledWith(unenforced.safe, undefined)
  })

  it('should, when the change of the row has expired, not read the queue', () => {
    jest.mocked(useQueuedGuardTransactions).mockReturnValue({ transactions: [] })

    renderHook(() => useAllowlistChangeBlock([IN_FORCE, EXPIRED], EXPIRED))

    expect(useQueuedGuardTransactions).toHaveBeenLastCalledWith(EXPIRED.safe, undefined)
  })

  describe('of a requested change', () => {
    const cancel = mockAllowlistCancel(IN_DELAY)
    const queuedCancel = queuedTransaction({ safeTxHash: cancel.safeTxHash })

    it('should, when nothing is queued, not block', () => {
      expect(blockOf([IN_DELAY], { transactions: [] }, IN_DELAY)).toBeUndefined()
    })

    it('should, when only the cancel that its row shows is queued, not block', () => {
      expect(blockOf([IN_DELAY, cancel], { transactions: [queuedCancel] }, IN_DELAY)).toBeUndefined()
    })

    it('should, when its cancel is queued and no row shows it yet, block', () => {
      expect(blockOf([IN_DELAY], { transactions: [queuedCancel] }, IN_DELAY)).toEqual({
        reason: 'queued',
        row: undefined,
      })
    })

    it('should, when another transaction is queued beside its cancel, block', () => {
      const transactions = [queuedCancel, queuedTransaction()]

      expect(blockOf([IN_DELAY, cancel], { transactions }, IN_DELAY)).toEqual({ reason: 'queued', row: undefined })
    })

    it('should, when its cancel also sets a guard of the Safe, block', () => {
      const transactions = [{ ...queuedCancel, setsGuard: true }]

      expect(blockOf([IN_DELAY, cancel], { transactions }, IN_DELAY)?.reason).toBe('guard-queued')
    })
  })

  it('should, when an applied removal waits for its guard to come off and another transaction is queued, block', () => {
    const removed = mockAllowlistAwaitingGuardRemoval()

    expect(blockOf([], { transactions: [queuedTransaction({ setsGuard: true })] }, removed)).toEqual({
      reason: 'guard-queued',
      row: undefined,
    })
  })
})

describe('useAllowlistSetupBlock', () => {
  const target = { chainId: SEPOLIA, safeAddress: fakerChecksummedAddress() }
  const setupBlockOf = (queue: QueuedGuardTransactions) => {
    jest.mocked(useQueuedGuardTransactions).mockReturnValue(queue)
    return renderHook(() => useAllowlistSetupBlock(target)).result.current
  }

  it('should read the queue of the Safe for the guard that the setup installs', () => {
    setupBlockOf({ transactions: [] })

    expect(useQueuedGuardTransactions).toHaveBeenLastCalledWith(
      { chainId: SEPOLIA, address: target.safeAddress },
      getPolicyGuardAddress(SEPOLIA),
    )
  })

  it('should, when nothing is queued, not block', () => {
    expect(setupBlockOf({ transactions: [] })).toBeUndefined()
  })

  it('should, when a queued transaction sets a guard of the Safe, block', () => {
    expect(setupBlockOf({ transactions: [queuedTransaction({ setsGuard: true })] })).toEqual({ reason: 'guard-queued' })
  })

  it.each(['loading', 'failed'] as const)('should, while the answer of the queue is %s, block', (unknown) => {
    expect(setupBlockOf({ transactions: [], unknown })).toEqual({ reason: unknown })
  })
})
