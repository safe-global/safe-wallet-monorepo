import type { PendingAllowlistPolicy, Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import type { QueueUnknown } from '../../AllowlistDrawer/resolveState'
import { changeOperationOf } from '../../utils/allowlistCancel'
import { findChangesBeside, isExpiredChange, type AllowlistRow } from '../../utils/allowlistStatus'
import type { QueuedApply } from '../../utils/queuedApply'
import { useQueuedApplyOfExpiredChange } from './useQueuedApplyOfExpiredChange'

type QueuedChange = {
  /** The queued apply of the row's own expired change or, for the rules in force, of an expired change beside them. */
  queuedApply: QueuedApply | QueueUnknown | undefined
  /** The queued transaction of a change beside the rules in force: its request, its apply or its cancel. */
  queuedTxHash?: string
}

export const useQueuedChange = (policy: AllowlistRow, policies: readonly Policy[], nowMs: number): QueuedChange => {
  const changesBeside = findChangesBeside(policies, policy)
  const isExpiredEditOrRemoval = isExpiredChange(policy, nowMs) && changeOperationOf(policy) !== 'create'
  const queuedApply = useQueuedApplyOfExpiredChange(
    policy,
    isExpiredEditOrRemoval ? [policy] : changesBeside.filter((change) => isExpiredChange(change, nowMs)),
  )
  const queued =
    changesBeside.find((change): change is PendingAllowlistPolicy => change.status === 'pending') ?? queuedApply

  return { queuedApply, queuedTxHash: typeof queued === 'object' ? queued.safeTxHash : undefined }
}
