import type { PendingAllowlistPolicy, Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import type { QueuedTransaction } from '../../AllowlistDrawer/AllowlistDrawer'
import type { QueueUnknown } from '../../AllowlistDrawer/resolveState'
import { changeOperationOf } from '../../utils/allowlistCancel'
import { findChangesBeside, isExpiredChange, type AllowlistRow } from '../../utils/allowlistStatus'
import type { QueuedApply } from '../../utils/queuedApply'
import { useQueuedApplyOfExpiredChange } from './useQueuedApplyOfExpiredChange'

type QueuedChange = {
  /** The queued apply of the row's own expired change or, for the rules in force, of the expired change beside them. */
  queuedApply: QueuedApply | QueueUnknown | undefined
  /** The queued transaction of a change beside the row: its request, its apply or its cancel. */
  queuedTransaction?: QueuedTransaction
}

const isExpiredEditOrRemoval = (row: AllowlistRow, nowMs: number): boolean =>
  isExpiredChange(row, nowMs) && changeOperationOf(row) !== 'create'

export const useQueuedChange = (policy: AllowlistRow, policies: readonly Policy[], nowMs: number): QueuedChange => {
  const changesBeside = findChangesBeside(policies, policy)
  const shownChanges = changeOperationOf(policy) ? [policy] : changesBeside
  const expiredChange = shownChanges.find((row) => isExpiredEditOrRemoval(row, nowMs))
  const queuedApply = useQueuedApplyOfExpiredChange(expiredChange ?? policy, !!expiredChange)

  const queuedRow = changesBeside.find((row): row is PendingAllowlistPolicy => row.status === 'pending')
  if (queuedRow) {
    const { safeTxHash } = queuedRow
    return { queuedApply, queuedTransaction: { safeTxHash, isExpired: isExpiredChange(queuedRow, nowMs) } }
  }
  if (typeof queuedApply === 'object') {
    return { queuedApply, queuedTransaction: { safeTxHash: queuedApply.safeTxHash, isExpired: true } }
  }
  return { queuedApply }
}
