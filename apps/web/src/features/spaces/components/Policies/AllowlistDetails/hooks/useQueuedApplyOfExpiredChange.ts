import type { QueueUnknown } from '../../AllowlistDrawer/resolveState'
import { useQueuedGuardTransactions } from '../../hooks/useQueuedGuardTransactions'
import { changeRootOf } from '../../utils/allowlistCancel'
import type { AllowlistRow } from '../../utils/allowlistStatus'
import type { QueuedGuardTransaction } from '../../utils/queuedGuardTransactions'

/** The queued apply of an expired change; `undefined` once the Safe's queue is read without one. */
export const useQueuedApplyOfExpiredChange = (
  policy: AllowlistRow,
  isExpired: boolean,
): QueuedGuardTransaction | QueueUnknown | undefined => {
  const guardAddress = policy.enforcement.via === 'guard' ? policy.enforcement.guardAddress : undefined
  const root = changeRootOf(policy)?.toLowerCase()
  const { transactions, unknown } = useQueuedGuardTransactions(
    policy.safe,
    isExpired && root ? guardAddress : undefined,
  )

  return transactions.find(({ appliedRoots }) => !!root && appliedRoots.includes(root)) ?? unknown
}
