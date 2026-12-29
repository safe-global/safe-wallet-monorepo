import { faker } from '@faker-js/faker'
import type { PendingGuardPoliciesCancellationDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { MOCK_SAFES, asActivePolicy, mockSpendingLimitPolicy } from '../../../../public/utils/policies'
import {
  MOCK_CHANGE_ROOT,
  POLICY_GUARD,
  mockActiveAllowlist,
  mockAllowlistChangePending,
  mockAllowlistRemovalScheduled,
  mockPendingAllowlist,
  withChangeRoot,
} from '../../../../public/utils/allowlistPolicies'
import { toAllowlistCancelId } from '../allowlistCancel'
import { mergeGuardCancellations } from '../mapGuardCancellations'

type CancellationDto = PendingGuardPoliciesCancellationDto
type AllowlistRow = Extract<Policy, { type: 'allowlist' }>

const queuedCancelTx = (overrides: Partial<CancellationDto['transaction']> = {}): CancellationDto['transaction'] => ({
  safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
  nonce: faker.number.int({ min: 1, max: 500 }),
  confirmations: 1,
  confirmationsRequired: 2,
  proposedAt: faker.number.int({ min: 1_700_000_000, max: 1_800_000_000 }),
  proposer: null,
  ...overrides,
})

const cancellationOf = (change: AllowlistRow, overrides: Partial<CancellationDto> = {}): CancellationDto => ({
  kind: 'guard-policies-cancellation',
  status: 'in-signing',
  safe: change.safe,
  guard: POLICY_GUARD,
  root: MOCK_CHANGE_ROOT,
  transaction: queuedCancelTx(),
  ...overrides,
})

describe('mergeGuardCancellations', () => {
  it('should, when a cancel is queued for a change that waits to be applied, add its row right after the row of that change', () => {
    const live = mockActiveAllowlist()
    const change = withChangeRoot(mockAllowlistChangePending())
    const spendingLimit = asActivePolicy(mockSpendingLimitPolicy())

    const policies = mergeGuardCancellations([cancellationOf(change)], [live, change, spendingLimit])

    expect(policies).toEqual([
      live,
      change,
      expect.objectContaining({ id: toAllowlistCancelId(change.id) }),
      spendingLimit,
    ])
  })

  it('should give the cancel row the rules and the operation of the change, and the transaction of the cancel', () => {
    const change = withChangeRoot(mockAllowlistRemovalScheduled())
    const proposer = fakerChecksummedAddress()
    const transaction = queuedCancelTx({ nonce: 71, confirmations: 1, confirmationsRequired: 3, proposer })

    const [, cancel] = mergeGuardCancellations([cancellationOf(change, { transaction })], [change])

    expect(cancel).toEqual({
      id: toAllowlistCancelId(change.id),
      type: 'allowlist',
      safe: change.safe,
      enforcement: change.enforcement,
      enabled: change.enabled,
      data: change.data,
      status: 'pending',
      operation: 'remove',
      step: 'cancel',
      root: MOCK_CHANGE_ROOT,
      safeTxHash: transaction.safeTxHash,
      nonce: 71,
      confirmationsSubmitted: 1,
      confirmationsRequired: 3,
      proposedAt: transaction.proposedAt,
      proposer,
    })
  })

  it('should give the cancel row no end to its signing window, as a cancel never expires', () => {
    const change = withChangeRoot(mockAllowlistChangePending())

    const [, cancel] = mergeGuardCancellations([cancellationOf(change)], [change])

    expect(cancel).not.toHaveProperty('expiresAt')
  })

  it('should leave the row of the change as it is', () => {
    const change = withChangeRoot(mockAllowlistChangePending())

    const [changeRow] = mergeGuardCancellations([cancellationOf(change)], [change])

    expect(changeRow).toBe(change)
  })

  it('should, when the cancel stops a change whose apply is queued, add its row after the row of the apply', () => {
    const queuedApply = withChangeRoot(mockPendingAllowlist({ operation: 'update', step: 'apply' }))

    const policies = mergeGuardCancellations([cancellationOf(queuedApply)], [queuedApply])

    expect(policies).toEqual([
      queuedApply,
      expect.objectContaining({
        id: toAllowlistCancelId(queuedApply.id),
        step: 'cancel',
        operation: 'update',
        root: MOCK_CHANGE_ROOT,
      }),
    ])
  })

  it('should, when the root and the guard differ from those of the change only in letter case, still add the cancel row', () => {
    const change = withChangeRoot(mockAllowlistChangePending())
    const cancellation = cancellationOf(change, {
      root: MOCK_CHANGE_ROOT.toUpperCase().replace('0X', '0x'),
      guard: POLICY_GUARD.toLowerCase(),
    })

    const policies = mergeGuardCancellations([cancellation], [change])

    expect(policies).toEqual([change, expect.objectContaining({ step: 'cancel', root: MOCK_CHANGE_ROOT })])
  })

  it.each([
    ['another Safe', { safe: MOCK_SAFES.grants }],
    ['the same address on another chain', { safe: { ...MOCK_SAFES.treasury, chainId: MOCK_SAFES.payroll.chainId } }],
    ['another guard', { guard: fakerChecksummedAddress() }],
    ['another root', { root: faker.string.hexadecimal({ length: 64, casing: 'lower' }) }],
  ])('should, when the cancel is for %s, add no row', (_, overrides) => {
    const change = withChangeRoot(mockAllowlistChangePending())

    const policies = mergeGuardCancellations([cancellationOf(change, overrides)], [change])

    expect(policies).toEqual([change])
  })

  it('should, when the allowlist waits for no change, add no row', () => {
    const live = mockActiveAllowlist()

    const policies = mergeGuardCancellations([cancellationOf(live)], [live])

    expect(policies).toEqual([live])
  })

  it('should, when two cancels are queued for the same change, show the one with the lower nonce even if the other is ready', () => {
    const change = withChangeRoot(mockAllowlistChangePending())
    const lowerInSigning = cancellationOf(change, { status: 'in-signing', transaction: queuedCancelTx({ nonce: 7 }) })
    const higherReady = cancellationOf(change, {
      status: 'ready',
      transaction: queuedCancelTx({ nonce: 8, confirmations: 2, confirmationsRequired: 2 }),
    })

    const policies = mergeGuardCancellations([higherReady, lowerInSigning], [change])

    expect(policies).toEqual([
      change,
      expect.objectContaining({ safeTxHash: lowerInSigning.transaction.safeTxHash, nonce: 7 }),
    ])
  })

  it('should, when two cancels of the same change share a nonce, show the one that is ready to execute', () => {
    const change = withChangeRoot(mockAllowlistChangePending())
    const inSigning = cancellationOf(change, { status: 'in-signing', transaction: queuedCancelTx({ nonce: 7 }) })
    const ready = cancellationOf(change, {
      status: 'ready',
      transaction: queuedCancelTx({ nonce: 7, confirmations: 2, confirmationsRequired: 2 }),
    })

    const policies = mergeGuardCancellations([inSigning, ready], [change])

    expect(policies).toEqual([
      change,
      expect.objectContaining({ safeTxHash: ready.transaction.safeTxHash, confirmationsSubmitted: 2 }),
    ])
  })

  it('should, when a proposer who is no signer queued the cancel, show it with no signature', () => {
    const change = withChangeRoot(mockAllowlistChangePending())
    const proposer = fakerChecksummedAddress()
    const cancellation = cancellationOf(change, {
      transaction: queuedCancelTx({ confirmations: 0, confirmationsRequired: 2, proposer }),
    })

    const [, cancel] = mergeGuardCancellations([cancellation], [change])

    expect(cancel).toMatchObject({ confirmationsSubmitted: 0, confirmationsRequired: 2, proposer })
  })

  it('should, when the proposer of the cancel is not known, leave it off the row', () => {
    const change = withChangeRoot(mockAllowlistChangePending())
    const cancellation = cancellationOf(change, { transaction: queuedCancelTx({ proposer: null }) })

    const [, cancel] = mergeGuardCancellations([cancellation], [change])

    expect(cancel).not.toHaveProperty('proposer')
  })

  it('should, when no cancel is queued, return the rows as they are', () => {
    const policies: Policy[] = [mockActiveAllowlist(), withChangeRoot(mockAllowlistChangePending())]

    expect(mergeGuardCancellations([], policies)).toBe(policies)
  })
})
