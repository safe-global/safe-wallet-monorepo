import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import type { CancellableChange } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import { INVALIDATED_ROOT_LABEL } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { AllowlistCancelRow } from './allowlistCancel'
import { cancellableChangeOf, delayedChangeOf, type AllowlistRow } from './allowlistStatus'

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
  if (policy.status === 'active') {
    return policy.scheduledChange
  }
  if (policy.status === 'pending' && policy.step === 'apply') {
    return policy
  }

  return undefined
}

/** What a cancel of the change that the row requests or applies has to invalidate. */
export const getCancelAllowlistRequest = (
  policy: AllowlistRow,
  configurations?: PolicyConfiguration[],
): CancelAllowlistRequest | undefined => {
  const requested = getRequestedChange(policy)
  const change = requested && cancellableChangeOf(requested.operation)
  if (!requested?.root || !change) {
    return undefined
  }

  return { change, root: requested.root, configurations, nonce: requested.nonce }
}

/** What the queued cancel of the row withdraws, for the review a signer confirms it in. */
export const getQueuedCancelRequest = (
  cancel: AllowlistCancelRow,
  configurations?: PolicyConfiguration[],
): CancelAllowlistRequest | undefined =>
  cancel.root ? { change: delayedChangeOf(cancel.operation), root: cancel.root, configurations } : undefined

/** Names a root in the review of a cancel: only the root of the change that the cancel stops has a name. */
export const describeCancelledRoot =
  ({ root, change }: Pick<CancelAllowlistRequest, 'root' | 'change'>) =>
  (invalidated: string): string | undefined =>
    invalidated.toLowerCase() === root.toLowerCase() ? INVALIDATED_ROOT_LABEL[change] : undefined
