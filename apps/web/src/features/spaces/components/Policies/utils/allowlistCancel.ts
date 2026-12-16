import type {
  PendingAllowlistPolicy,
  PendingPolicyOperation,
  Policy,
} from '@safe-global/views/features/spaces/components/Policies/types'

type AllowlistRow = Extract<Policy, { type: 'allowlist' }>

export type AllowlistCancelRow = PendingAllowlistPolicy & { step: 'cancel' }

/** The id of the cancel row queued for a change, which sits beside the row of that change. */
export const toAllowlistCancelId = (changeRowId: string): string => `${changeRowId}:cancel`

export const isCancelRow = (policy: Policy): policy is AllowlistCancelRow =>
  policy.type === 'allowlist' && policy.status !== 'active' && policy.step === 'cancel'

/** The root of the change the row requests, applies or waits to apply; unset on a row that shows no change. */
export const changeRootOf = (policy: AllowlistRow): string | undefined =>
  policy.status === 'active' ? policy.scheduledChange?.root : policy.root

/** What the change of the row does to the allowlist; unset on a row that shows no change. */
export const changeOperationOf = (policy: AllowlistRow): PendingPolicyOperation | undefined =>
  policy.status === 'active' ? policy.scheduledChange?.operation : policy.operation

/** The cancel queued or processing for the change that `change` shows. */
export const findCancelRow = (
  policies: readonly Policy[],
  change: Pick<Policy, 'id'>,
): AllowlistCancelRow | undefined =>
  policies.filter(isCancelRow).find((policy) => policy.id === toAllowlistCancelId(change.id))

/** The row of the change that `cancel` stops; unset once that row has left the table. */
export const findCancelledChange = (
  policies: readonly Policy[],
  cancel: Pick<Policy, 'id'>,
): AllowlistRow | undefined =>
  policies.find(
    (policy): policy is AllowlistRow => policy.type === 'allowlist' && toAllowlistCancelId(policy.id) === cancel.id,
  )
