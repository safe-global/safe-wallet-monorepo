import { sameAddress } from '@safe-global/utils/utils/addresses'
import type { PendingGuardPoliciesCancellationDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import {
  isAllowlistPolicy,
  isSamePolicySafe,
  type Policy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { changeOperationOf, changeRootOf, toAllowlistCancelId, type AllowlistCancelRow } from './allowlistCancel'
import type { AllowlistRow } from './allowlistStatus'

const STATUS_RANK: Record<PendingGuardPoliciesCancellationDto['status'], number> = { ready: 1, 'in-signing': 0 }

// When a change has several cancels queued, its cancel row shows the one that runs first: the lowest nonce, a signed one on a tie.
const byExecutionOrder = (a: PendingGuardPoliciesCancellationDto, b: PendingGuardPoliciesCancellationDto): number =>
  a.transaction.nonce - b.transaction.nonce || STATUS_RANK[b.status] - STATUS_RANK[a.status]

const stops = (dto: PendingGuardPoliciesCancellationDto, change: AllowlistRow): boolean =>
  change.enforcement.via === 'guard' &&
  sameAddress(change.enforcement.guardAddress, dto.guard) &&
  isSamePolicySafe(change.safe, dto.safe) &&
  changeRootOf(change)?.toLowerCase() === dto.root.toLowerCase()

/** The cancel never expires, so its row carries no `expiresAt`; it shows the allowlist as the change it stops would leave it. */
const toCancelRow = (
  { transaction }: PendingGuardPoliciesCancellationDto,
  change: AllowlistRow,
): AllowlistCancelRow | undefined => {
  const operation = changeOperationOf(change)
  const root = changeRootOf(change)
  if (!operation || !root) return undefined

  return {
    id: toAllowlistCancelId(change.id),
    type: 'allowlist',
    safe: change.safe,
    enforcement: change.enforcement,
    enabled: change.enabled,
    data: change.data,
    status: 'pending',
    operation,
    step: 'cancel',
    root,
    safeTxHash: transaction.safeTxHash,
    nonce: transaction.nonce,
    confirmationsSubmitted: transaction.confirmations,
    confirmationsRequired: transaction.confirmationsRequired,
    proposedAt: transaction.proposedAt,
    ...(transaction.proposer && { proposer: transaction.proposer }),
  }
}

/** A change with queued cancels gets one cancel row, right after its own row, which keeps its status. */
export const mergeGuardCancellations = (
  dtos: readonly PendingGuardPoliciesCancellationDto[],
  policies: Policy[],
): Policy[] => {
  if (dtos.length === 0) return policies
  const ranked = [...dtos].sort(byExecutionOrder)

  return policies.flatMap((policy): Policy[] => {
    if (!isAllowlistPolicy(policy)) return [policy]

    const dto = ranked.find((candidate) => stops(candidate, policy))
    const cancel = dto && toCancelRow(dto, policy)
    return cancel ? [policy, cancel] : [policy]
  })
}
