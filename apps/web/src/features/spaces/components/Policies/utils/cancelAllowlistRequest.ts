import type { SpacePoliciesGetPendingPoliciesV1ApiResponse } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import type { CancellableChange } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import { isSamePolicySafe, type PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'
import { cancellableChangeOf, type AllowlistRow } from './allowlistStatus'

export type CancelAllowlistRequest = {
  change: CancellableChange
  /** The root of the requested change, which the cancel invalidates. */
  root: string
  /** What CGW stored for the root, so the review can list the rules the cancel withdraws. */
  configurations?: PolicyConfiguration[]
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

/** What a cancel of the change that the row requests or applies has to invalidate. */
export const getCancelAllowlistRequest = (
  policy: AllowlistRow,
  configurations?: PolicyConfiguration[],
): CancelAllowlistRequest | undefined => {
  const requested = getRequestedChange(policy)
  const change = requested && cancellableChangeOf(requested.operation)
  if (!requested?.root || !change) return undefined

  return { change, root: requested.root, configurations, nonce: requested.nonce }
}

/** Whether CGW still lists the request whose root the cancel invalidated, so the cancel is not served yet. */
export const isCancelAwaitingServe = (
  pending: SpacePoliciesGetPendingPoliciesV1ApiResponse,
  safe: PolicySafe,
  root: string,
): boolean =>
  pending.some(
    (dto) =>
      dto.kind === 'delayed-guard-policies' &&
      isSamePolicySafe(dto.safe, safe) &&
      root.toLowerCase() === dto.root.toLowerCase(),
  )
