import { useMemo } from 'react'
import type { Policy, PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import type { PolicyGuardTarget } from '@/features/policy-guard/public/types'
import type { ActiveAllowlistPolicy, AllowlistChangeBlock } from '../AllowlistDrawer/resolveState'
import { isEditable } from '../RecipientAllowlistFlow/utils/existingAllowlists'
import { changeRootOf, findCancelRow } from '../utils/allowlistCancel'
import { changeRowsBeside, findChangeInProgress, isExpiredChange, type AllowlistRow } from '../utils/allowlistStatus'
import type { QueuedGuardTransaction } from '../utils/queuedGuardTransactions'
import { usePoliciesClock } from './usePoliciesClock'
import { useQueuedGuardTransactions, type QueuedGuardTransactions } from './useQueuedGuardTransactions'

const showsTransaction = (row: AllowlistRow, { safeTxHash, appliedRoots }: QueuedGuardTransaction): boolean => {
  if (row.status !== 'active') {
    return row.safeTxHash === safeTxHash
  }
  const root = changeRootOf(row)?.toLowerCase()

  return !!root && appliedRoots.includes(root)
}

/** The apply takes the nonce of the cancel its row shows, so only one of the two can execute. */
const isShownCancel = (
  policies: readonly Policy[],
  change: AllowlistRow,
  { safeTxHash, setsGuard }: QueuedGuardTransaction,
): boolean => !setsGuard && findCancelRow(policies, change)?.safeTxHash === safeTxHash

const toQueuedBlock = ({ setsGuard }: QueuedGuardTransaction, row?: AllowlistRow): AllowlistChangeBlock => ({
  reason: setsGuard ? 'guard-queued' : 'queued',
  row,
})

const resolveChangeBlock = (
  policies: readonly Policy[],
  allowlist: ActiveAllowlistPolicy,
  { transactions, unknown }: QueuedGuardTransactions,
  nowMs: number,
): AllowlistChangeBlock | undefined => {
  const queued = transactions.find((transaction) => !isShownCancel(policies, allowlist, transaction))
  if (queued) {
    return toQueuedBlock(
      queued,
      changeRowsBeside(policies, allowlist).find((row) => showsTransaction(row, queued)),
    )
  }

  const row = isEditable(allowlist) ? findChangeInProgress(policies, allowlist, nowMs) : undefined
  if (row) {
    return row.status === 'pending' ? { reason: 'queued', row } : { reason: 'requested' }
  }

  return unknown && { reason: unknown }
}

/** Why no transaction can be started from the allowlist's row now; `undefined` once one can. */
export const useAllowlistChangeBlock = (
  policies: readonly Policy[],
  allowlist: ActiveAllowlistPolicy,
): AllowlistChangeBlock | undefined => {
  const now = usePoliciesClock()
  const { enforcement } = allowlist
  const startsTransaction = allowlist.enabled && !isExpiredChange(allowlist, now)
  const queue = useQueuedGuardTransactions(
    allowlist.safe,
    startsTransaction && enforcement.via === 'guard' ? enforcement.guardAddress : undefined,
  )

  return useMemo(() => resolveChangeBlock(policies, allowlist, queue, now), [policies, allowlist, queue, now])
}

const NO_SAFE: PolicySafe = { chainId: '', address: '' }

/** Why a first allowlist can't be set up on the Safe now; without a target no queue is read. */
export const useAllowlistSetupBlock = (target: PolicyGuardTarget | undefined): AllowlistChangeBlock | undefined => {
  const {
    transactions: [queued],
    unknown,
  } = useQueuedGuardTransactions(
    target ? { chainId: target.chainId, address: target.safeAddress } : NO_SAFE,
    target && getPolicyGuardAddress(target.chainId),
  )

  return queued ? toQueuedBlock(queued) : unknown && { reason: unknown }
}
