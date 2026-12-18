import type { ActivePolicyDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import {
  isAllowlistPolicy,
  type AllowlistEntry,
  type AllowlistPolicy,
  type AllowlistPolicyData,
  type AllowlistRecipient,
  type FailedAllowlistPolicy,
  type PendingAllowlistPolicy,
  type Policy,
  type PolicyTokenInfo,
  type QueuedAllowlistPolicy,
  type SpendingLimitPolicy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { mapActivePolicies } from '../../components/Policies/utils/mapActivePolicies'
import {
  MODULE_GUARD_ONLY,
  TRANSACTION_GUARD_ONLY,
  mockTreasuryAllowlistDtos,
} from '../../components/Policies/mocks/activePolicies'
import { MOCK_ADDRESSES, MOCK_SAFES, MOCK_TOKENS, asActivePolicy, mockMultiSpenderPolicy } from './policies'
import { mockNow } from '@/stories/mocks/now'

export const POLICY_GUARD = '0x1a4F7b8C9d0E1f2A3b4C5d6E7f8091A2b3C4c802'

const DAY = 86_400

const secondsFromNow = (seconds: number): number => Math.floor(mockNow() / 1_000) + seconds

const RECIPIENTS: AllowlistRecipient[] = [
  { account: MOCK_ADDRESSES.alice, permission: 'ALWAYS' },
  { account: MOCK_ADDRESSES.bob, permission: 'ALWAYS' },
  { account: MOCK_ADDRESSES.unresolved, permission: 'ONCE' },
]

const mockEntries = (): AllowlistEntry[] => [
  { token: MOCK_TOKENS.usdc, recipients: [...RECIPIENTS] },
  { token: MOCK_TOKENS.usdt, recipients: RECIPIENTS.slice(0, 2) },
]

/** A removal's row: it leaves no rule of the ones in force. */
const mockRemovalData = (): AllowlistPolicyData => ({ entries: [], baseline: mockEntries() })

export const mockAllowlistPolicy = (overrides: Partial<AllowlistPolicy> = {}): AllowlistPolicy => ({
  id: '0xallowlist-treasury',
  type: 'allowlist',
  safe: MOCK_SAFES.treasury,
  enforcement: { via: 'guard', guardAddress: POLICY_GUARD },
  enabled: true,
  spendingLimitsCovered: true,
  data: { entries: mockEntries() },
  ...overrides,
})

export const mockActiveAllowlist = (): AllowlistPolicy & { status: 'active' } => asActivePolicy(mockAllowlistPolicy())

/** `change` as the row of a change to `allowlist`, which the table lists beside the row of the rules in force. */
export const asAllowlistChangeRow = <T extends Extract<Policy, { type: 'allowlist' }>>(
  allowlist: Pick<AllowlistPolicy, 'id' | 'safe'>,
  change: T,
): T => ({ ...change, id: `${allowlist.id}:change`, safe: allowlist.safe })

const MOCK_ETH: PolicyTokenInfo = {
  address: ZERO_ADDRESS,
  symbol: 'ETH',
  decimals: 18,
  logoUri: 'mock-assets/safe-transaction-assets.safe.global/chains/1/currency_logo.webp',
}

/** The treasury's allowlist as CGW sends it: ERC20 tokens named by their metadata, ETH by the chain config. */
export const mockCgwAllowlist = (
  dtos: ActivePolicyDto[] = mockTreasuryAllowlistDtos(),
): AllowlistPolicy & { status: 'active' } => {
  const policy = mapActivePolicies(dtos, () => MOCK_ETH).find(isAllowlistPolicy)
  if (policy?.status !== 'active') {
    throw new Error('The DTOs map to no active allowlist')
  }

  return policy
}

export const mockCgwUnenforcedAllowlist = (): AllowlistPolicy & { status: 'active' } =>
  mockCgwAllowlist(mockTreasuryAllowlistDtos(MODULE_GUARD_ONLY))

export const mockCgwUncoveredAllowlist = (): AllowlistPolicy & { status: 'active' } =>
  mockCgwAllowlist(mockTreasuryAllowlistDtos(TRANSACTION_GUARD_ONLY))

/** The transaction slot is empty, so the row reads "Not enforced". */
export const mockUnenforcedAllowlist = (): AllowlistPolicy & { status: 'active' } =>
  asActivePolicy(mockAllowlistPolicy({ id: '0xallowlist-unenforced', enabled: false }))

export const mockPartlyEnabledAllowlist = (
  missingGuardSlot: NonNullable<AllowlistPolicy['missingGuardSlot']>,
): AllowlistPolicy & { status: 'active' } =>
  asActivePolicy(mockAllowlistPolicy({ id: '0xallowlist-partly-enabled', enabled: false, missingGuardSlot }))

/** Queued and short of its threshold. */
export const mockPendingAllowlist = (overrides: Partial<QueuedAllowlistPolicy> = {}): QueuedAllowlistPolicy => ({
  ...mockAllowlistPolicy({ id: '0xallowlist-pending', safe: MOCK_SAFES.payroll }),
  status: 'pending',
  operation: 'create',
  safeTxHash: '0x4b7e2c9a1d3f5e60718293a4b5c6d7e8f9012345678990abcdef0123456789cd',
  nonce: 43,
  confirmationsSubmitted: 1,
  confirmationsRequired: 2,
  proposedAt: 1_781_300_000,
  expiresAt: secondsFromNow(6.5 * DAY),
  ...overrides,
})

/** Every signature collected; the transaction is waiting only for execution. */
export const mockFullySignedPendingAllowlist = (): QueuedAllowlistPolicy =>
  mockPendingAllowlist({ id: '0xallowlist-pending-full', confirmationsSubmitted: 2 })

/** Its signing window closed before every signature was in. */
export const mockExpiredPendingAllowlist = (): QueuedAllowlistPolicy =>
  mockPendingAllowlist({ id: '0xallowlist-expired', expiresAt: secondsFromNow(-DAY) })

export const mockPendingAllowlistUpdate = (): QueuedAllowlistPolicy =>
  mockPendingAllowlist({ id: '0xallowlist-pending-update', operation: 'update' })

export const mockPendingAllowlistRemoval = (): QueuedAllowlistPolicy =>
  mockPendingAllowlist({ id: '0xallowlist-pending-remove', operation: 'remove', data: mockRemovalData() })

const MOCK_NEW_RECIPIENT = '0x0000000000000000000000000000000000000ca1'

/** An edit of the treasury's allowlist: adds a recipient and a token, drops another of each. */
export const mockPendingAllowlistEdit = (): QueuedAllowlistPolicy =>
  mockPendingAllowlist({
    id: '0xallowlist-pending-edit',
    safe: MOCK_SAFES.treasury,
    operation: 'update',
    data: {
      entries: [
        {
          token: MOCK_TOKENS.usdc,
          recipients: [...RECIPIENTS.slice(0, 2), { account: MOCK_NEW_RECIPIENT, permission: 'ALWAYS' }],
        },
        { token: MOCK_TOKENS.unknown, recipients: RECIPIENTS.slice(0, 1) },
      ],
      baseline: mockEntries(),
    },
  })

/** A new allowlist, executed and waiting out the guard's delay before it is enforced. */
export const mockActivatingAllowlist = (): AllowlistPolicy & { status: 'active' } =>
  asActivePolicy(
    mockAllowlistPolicy({
      id: '0xallowlist-activating',
      scheduledChange: {
        operation: 'create',
        appliesAt: secondsFromNow(DAY - 60),
        expiresAt: secondsFromNow(8 * DAY - 60),
        requestedAt: secondsFromNow(-60),
      },
    }),
  )

/** The guard's delay is over: the request can be applied until its window closes. */
export const mockReadyToApplyAllowlist = (
  operation: 'create' | 'update' = 'create',
): AllowlistPolicy & { status: 'active' } =>
  asActivePolicy(
    mockAllowlistPolicy({
      id: `0xallowlist-ready-${operation}`,
      scheduledChange: {
        operation,
        appliesAt: secondsFromNow(-DAY),
        expiresAt: secondsFromNow(6 * DAY),
        requestedAt: secondsFromNow(-2 * DAY),
      },
    }),
  )

/** Nobody applied the request before its window closed. */
export const mockExpiredRequestAllowlist = (
  operation: 'create' | 'update' | 'remove' = 'create',
): AllowlistPolicy & { status: 'active' } =>
  asActivePolicy(
    mockAllowlistPolicy({
      id: `0xallowlist-expired-request-${operation}`,
      ...(operation === 'remove' && { data: mockRemovalData() }),
      scheduledChange: {
        operation,
        appliesAt: secondsFromNow(-8 * DAY),
        expiresAt: secondsFromNow(-DAY),
        requestedAt: secondsFromNow(-9 * DAY),
      },
    }),
  )

/** An executed change waiting out the guard's delay, listed beside the live allowlist. */
export const mockAllowlistChangePending = (): AllowlistPolicy & { status: 'active' } =>
  asActivePolicy(
    mockAllowlistPolicy({
      id: '0xallowlist-change-pending',
      scheduledChange: {
        operation: 'update',
        appliesAt: secondsFromNow(DAY - 60),
        expiresAt: secondsFromNow(8 * DAY - 60),
        requestedAt: secondsFromNow(-60),
      },
    }),
  )

/** An executed removal waits out the delay; the allowlist stays active until a second transaction applies it. */
export const mockAllowlistRemovalScheduled = (): AllowlistPolicy & { status: 'active' } =>
  asActivePolicy(
    mockAllowlistPolicy({
      id: '0xallowlist-removal-scheduled',
      data: mockRemovalData(),
      scheduledChange: {
        operation: 'remove',
        appliesAt: secondsFromNow(DAY - 60),
        expiresAt: secondsFromNow(8 * DAY - 60),
        requestedAt: secondsFromNow(-60),
      },
    }),
  )

/** The removal is applied: no rule is left, and the guard only lets itself be taken off. */
export const mockAllowlistAwaitingGuardRemoval = (): AllowlistPolicy & { status: 'active' } =>
  asActivePolicy(
    mockAllowlistPolicy({
      id: '0xallowlist-awaiting-guard-removal',
      data: { entries: [] },
      awaitingGuardRemoval: true,
    }),
  )

/** Executed, and CGW does not serve the change yet. */
export const mockProcessingAllowlist = (overrides: Partial<PendingAllowlistPolicy> = {}): PendingAllowlistPolicy => ({
  ...mockFullySignedPendingAllowlist(),
  id: '0xallowlist-processing',
  status: 'activating',
  ...overrides,
})

/** Executed but reverted: nothing changed on the Safe. */
export const mockFailedAllowlist = (): FailedAllowlistPolicy => ({
  ...mockFullySignedPendingAllowlist(),
  id: '0xallowlist-failed',
  status: 'failed',
})

/** The treasury's spending limit on USDC, USDT and a token its allowlist leaves out, which the allowlist blocks. */
export const mockPartiallyBlockedSpendingLimit = (): SpendingLimitPolicy & { status: 'active' } =>
  asActivePolicy({
    ...mockMultiSpenderPolicy(),
    id: '0xspending-limit-partially-blocked',
    allowlistBlock: { allowlistId: mockActiveAllowlist().id, tokens: [MOCK_TOKENS.unknown], blocksAll: false },
  })

/** The treasury's spending limit on a single token its allowlist leaves out, so none of it can be used. */
export const mockBlockedSpendingLimit = (): SpendingLimitPolicy & { status: 'active' } => {
  const { data } = mockMultiSpenderPolicy()

  return asActivePolicy({
    ...mockMultiSpenderPolicy(),
    id: '0xspending-limit-blocked',
    data: { spenders: data.spenders.filter(({ spender }) => spender === MOCK_ADDRESSES.unresolved) },
    allowlistBlock: { allowlistId: mockActiveAllowlist().id, tokens: [MOCK_TOKENS.unknown], blocksAll: true },
  })
}
