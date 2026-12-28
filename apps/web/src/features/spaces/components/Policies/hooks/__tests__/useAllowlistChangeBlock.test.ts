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
  mockPartlyEnabledAllowlist,
  mockPendingAllowlist,
  mockReadyToApplyAllowlist,
  withChangeRoot,
} from '../../../../public/utils/allowlistPolicies'
import type { AllowlistRow } from '../../utils/allowlistStatus'
import type { QueuedGuardTransaction } from '../../utils/queuedGuardTransactions'
import { useAllowlistChangeBlock, useAllowlistSetupBlock, useStuckChangeBlock } from '../useAllowlistChangeBlock'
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

const blockOf = (rowsBeside: Policy[], queue: QueuedGuardTransactions) => {
  jest.mocked(useQueuedGuardTransactions).mockReturnValue(queue)
  return renderHook(() => useAllowlistChangeBlock([IN_FORCE, ...rowsBeside], IN_FORCE)).result.current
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

  it('should, when the allowlist waits for its guard to come off, not read the queue', () => {
    const removed = mockAllowlistAwaitingGuardRemoval()
    jest.mocked(useQueuedGuardTransactions).mockReturnValue({ transactions: [] })

    renderHook(() => useAllowlistChangeBlock([removed], removed))

    expect(useQueuedGuardTransactions).toHaveBeenLastCalledWith(removed.safe, undefined)
  })

  it('should, when the cancel of an expired change failed, not block', () => {
    const cancel: Policy = { ...mockAllowlistCancel(EXPIRED), status: 'failed' }

    expect(blockOf([EXPIRED, cancel], { transactions: [] })).toBeUndefined()
  })

  it('should, without an allowlist, not block', () => {
    jest.mocked(useQueuedGuardTransactions).mockReturnValue({ transactions: [] })

    expect(renderHook(() => useAllowlistChangeBlock([], undefined)).result.current).toBeUndefined()
  })

  it.each([
    ['only in the transaction slot', 'module', { reason: 'guard-queued', row: undefined }],
    ['only in the module slot, where it checks no owner', 'transaction', undefined],
  ] as const)('should, when the guard is %s, answer a queued guard setter accordingly', (_, missingSlot, expected) => {
    const partlyEnabled = mockPartlyEnabledAllowlist(missingSlot)
    jest.mocked(useQueuedGuardTransactions).mockReturnValue({ transactions: [queuedTransaction({ setsGuard: true })] })

    expect(renderHook(() => useAllowlistChangeBlock([partlyEnabled], partlyEnabled)).result.current).toEqual(expected)
  })

  it.each(['module', 'transaction'] as const)(
    'should, when the guard lacks the %s slot and the cancel of an expired change is queued, name the row of the cancel',
    (missingSlot) => {
      const partlyEnabled = { ...mockPartlyEnabledAllowlist(missingSlot), safe: IN_FORCE.safe }
      const cancel = mockAllowlistCancel(EXPIRED)
      const queued = queuedTransaction({ safeTxHash: cancel.safeTxHash })
      jest.mocked(useQueuedGuardTransactions).mockReturnValue({ transactions: [queued] })

      expect(
        renderHook(() => useAllowlistChangeBlock([partlyEnabled, EXPIRED, cancel], partlyEnabled)).result.current,
      ).toEqual({ reason: 'queued', row: cancel })
    },
  )
})

describe('useStuckChangeBlock', () => {
  const NONCE = 20
  const cancel = { ...mockAllowlistCancel(IN_DELAY), nonce: NONCE }
  const queuedApply = mockPendingAllowlist({ operation: 'update', step: 'apply', nonce: NONCE })
  const setterAt = (nonce: number): QueuedGuardTransactions => ({
    transactions: [queuedTransaction({ setsGuard: true, nonce })],
  })

  const stuckBlockOf = (rows: Policy[], change: AllowlistRow, queue: QueuedGuardTransactions) => {
    jest.mocked(useQueuedGuardTransactions).mockReturnValue(queue)
    return renderHook(() => useStuckChangeBlock(rows, change)).result.current
  }

  it('should, when a requested change would get the next nonce and a guard setter is queued, block', () => {
    expect(stuckBlockOf([IN_DELAY], IN_DELAY, setterAt(NONCE))).toEqual({ reason: 'guard-queued' })
  })

  it('should, when another transaction of the guard is queued, not block a requested change', () => {
    expect(stuckBlockOf([IN_DELAY], IN_DELAY, { transactions: [queuedTransaction()] })).toBeUndefined()
  })

  it.each(['loading', 'failed'] as const)(
    'should, while the answer of the queue is %s, block a requested change but not the cancel of a queued apply',
    (unknown) => {
      const queue = { transactions: [], unknown }

      expect(stuckBlockOf([IN_DELAY], IN_DELAY, queue)).toEqual({ reason: unknown })
      expect(stuckBlockOf([queuedApply], queuedApply, queue)).toBeUndefined()
    },
  )

  it.each([
    ['the apply that takes the nonce of a queued cancel', [IN_DELAY, cancel], IN_DELAY],
    ['the cancel that takes the nonce of a queued apply', [queuedApply], queuedApply],
  ])('should block %s only behind a guard setter with a lower nonce', (_, rows, change) => {
    expect(stuckBlockOf(rows, change, setterAt(NONCE - 1))).toEqual({ reason: 'guard-queued' })
    expect(stuckBlockOf(rows, change, setterAt(NONCE))).toBeUndefined()
    expect(stuckBlockOf(rows, change, setterAt(NONCE + 1))).toBeUndefined()
  })

  it('should, when the guard is only in the module slot, not read the queue', () => {
    const partlyEnabled = { ...mockPartlyEnabledAllowlist('transaction'), safe: IN_DELAY.safe }

    stuckBlockOf([partlyEnabled, IN_DELAY], IN_DELAY, { transactions: [] })

    expect(useQueuedGuardTransactions).toHaveBeenLastCalledWith(IN_DELAY.safe, undefined)
  })

  it.each([
    ['has no requested change', IN_FORCE],
    ['shows a setup, which has no rules in force', mockReadyToApplyAllowlist('create')],
    ['shows an expired change', EXPIRED],
    ['shows a queued cancel', cancel],
  ])('should, when the row %s, not read the queue', (_, row) => {
    stuckBlockOf([row], row, { transactions: [] })

    expect(useQueuedGuardTransactions).toHaveBeenLastCalledWith(row.safe, undefined)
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

  it('should, when a queued transaction sets no guard of the Safe, not block', () => {
    expect(setupBlockOf({ transactions: [queuedTransaction()] })).toBeUndefined()
  })

  it('should, when a queued transaction sets a guard of the Safe, block', () => {
    expect(setupBlockOf({ transactions: [queuedTransaction({ setsGuard: true })] })).toEqual({ reason: 'guard-queued' })
  })

  it.each(['loading', 'failed'] as const)('should, while the answer of the queue is %s, block', (unknown) => {
    expect(setupBlockOf({ transactions: [], unknown })).toEqual({ reason: unknown })
  })
})
