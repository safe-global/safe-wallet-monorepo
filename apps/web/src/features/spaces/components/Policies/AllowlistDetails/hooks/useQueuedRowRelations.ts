import { useMemo } from 'react'
import type { PendingAllowlistPolicy, Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import type { RelatedTransactions } from '../../AllowlistDrawer/relatedTransactions'
import { findCancelRow, findCancelledChange, isCancelRow } from '../../utils/allowlistCancel'
import { isFullySigned } from '../../utils/allowlistStatus'
import { useIsBehindLowerNonce } from './useIsBehindLowerNonce'

/** What the Safe's other rows tell the panel of a queued allowlist transaction: its cancel, or the change it cancels. */
export const useQueuedRowRelations = (
  policy: PendingAllowlistPolicy,
  policies: readonly Policy[],
): RelatedTransactions => {
  const cancel = useMemo(() => (isCancelRow(policy) ? undefined : findCancelRow(policies, policy)), [policies, policy])
  const cancelledChange = useMemo(
    () => (isCancelRow(policy) ? findCancelledChange(policies, policy) : undefined),
    [policies, policy],
  )
  const queuedApply =
    cancelledChange?.status === 'pending' && cancelledChange.step === 'apply' ? cancelledChange : undefined
  const isApplyBehindLowerNonce = useIsBehindLowerNonce(
    queuedApply ?? policy,
    !!queuedApply && isFullySigned(queuedApply),
  )

  return useMemo(
    () => ({ cancel, cancelledChange, isApplyBehindLowerNonce: queuedApply ? isApplyBehindLowerNonce : undefined }),
    [cancel, cancelledChange, queuedApply, isApplyBehindLowerNonce],
  )
}
