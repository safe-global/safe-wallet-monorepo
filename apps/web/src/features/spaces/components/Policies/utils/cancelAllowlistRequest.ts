import type { SpacePoliciesGetPendingPoliciesV1ApiResponse } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import type { CancellableChange } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import { isSamePolicySafe, type PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'
import { cancellableChangeOf, type AllowlistRow } from './allowlistStatus'
import type { GuardRemovalCleanup } from './mapDelayedGuardRequests'

export type CancelledRoot = {
  root: string
  /** The request the root belongs to; a removal requests a second root for its clean-up. */
  of: CancellableChange | 'cleanup'
  /** What CGW stored for the root, so the review can list the rules the cancel withdraws. */
  configurations?: PolicyConfiguration[]
}

export type CancelAllowlistRequest = {
  change: CancellableChange
  /** In the order the cancel invalidates them. */
  roots: CancelledRoot[]
  /** The nonce of the queued apply, which the cancel takes so that only one of the two can execute. */
  nonce?: number
}

const getRequestedChange = (
  policy: AllowlistRow,
): { operation: 'create' | 'update' | 'remove'; root?: string; nonce?: number } | undefined => {
  if (policy.status === 'active') return policy.scheduledChange
  if (policy.status === 'pending' && policy.step === 'apply') return policy

  return undefined
}

/**
 * What a cancel of the change that the row requests or applies has to invalidate. A removal's clean-up root is left
 * out while CGW does not list it: invalidating a root the guard does not hold reverts the whole batch.
 */
export const getCancelAllowlistRequest = (
  policy: AllowlistRow,
  cleanup?: GuardRemovalCleanup,
  configurations?: PolicyConfiguration[],
): CancelAllowlistRequest | undefined => {
  const requested = getRequestedChange(policy)
  const change = requested && cancellableChangeOf(requested.operation)
  if (!requested?.root || !change) return undefined

  const roots: CancelledRoot[] = [{ root: requested.root, of: change, configurations }]
  if (change === 'removal' && cleanup) {
    roots.push({ root: cleanup.root, of: 'cleanup', configurations: cleanup.configurations })
  }

  return { change, roots, nonce: requested.nonce }
}

/** Whether CGW still lists a request whose root the cancel invalidated, so the cancel is not served yet. */
export const isCancelAwaitingServe = (
  pending: SpacePoliciesGetPendingPoliciesV1ApiResponse,
  safe: PolicySafe,
  roots: readonly string[],
): boolean =>
  pending.some(
    (dto) =>
      dto.kind === 'delayed-guard-policies' &&
      isSamePolicySafe(dto.safe, safe) &&
      roots.some((root) => root.toLowerCase() === dto.root.toLowerCase()),
  )
