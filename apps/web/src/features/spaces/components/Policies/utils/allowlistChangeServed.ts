import {
  isActiveAllowlistPolicy,
  isAllowlistPolicy,
  isSamePolicySafe,
  type PendingAllowlistPolicy,
  type Policy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { changeRootOf, isCancelRow } from './allowlistCancel'
import type { AllowlistRow } from './allowlistStatus'

/** Whether CGW already serves what the executed transaction of `held` changed on its Safe. */
export const isAllowlistChangeServed = (held: PendingAllowlistPolicy, policies: readonly Policy[]): boolean => {
  const rows = policies.filter(
    (policy): policy is AllowlistRow =>
      isAllowlistPolicy(policy) && policy.status !== 'activating' && isSamePolicySafe(policy.safe, held.safe),
  )

  if (held.appliesOnExecution) {
    return rows.some(isActiveAllowlistPolicy)
  }
  if (held.step === 'remove-guard') {
    return !rows.some((row) => row.status === 'active' && row.awaitingGuardRemoval)
  }
  // An applied or cancelled root is gone, so the row of its change is; the row of a cancel only names that root.
  if (held.step === 'apply' || held.step === 'cancel') {
    return !rows.some((row) => !isCancelRow(row) && changeRootOf(row) === held.root)
  }

  return rows.some((row) => row.status === 'active' && row.scheduledChange?.root === held.root)
}
