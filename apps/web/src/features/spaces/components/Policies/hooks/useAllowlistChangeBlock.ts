import { useMemo } from 'react'
import type { Policy, PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import type { PolicyGuardTarget } from '@/features/policy-guard/public/types'
import type { ActiveAllowlistPolicy, AllowlistChangeBlock } from '../AllowlistDrawer/resolveState'
import { isEditable } from '../RecipientAllowlistFlow/utils/existingAllowlists'
import { changeRootOf } from '../utils/allowlistCancel'
import { changeRowsBeside, findChangeInProgress, type AllowlistRow } from '../utils/allowlistStatus'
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

const resolveChangeBlock = (
  policies: readonly Policy[],
  allowlist: ActiveAllowlistPolicy,
  { transactions: [queued], unknown }: QueuedGuardTransactions,
  nowMs: number,
): AllowlistChangeBlock | undefined => {
  if (queued) {
    return {
      reason: queued.setsGuard ? 'guard-queued' : 'queued',
      row: changeRowsBeside(policies, allowlist).find((row) => showsTransaction(row, queued)),
    }
  }

  const row = findChangeInProgress(policies, allowlist, nowMs)
  if (row) {
    return row.status === 'pending' ? { reason: 'queued', row } : { reason: 'requested' }
  }

  return unknown && { reason: unknown }
}

/** Why the Safe's allowlist can't be edited or removed now; `undefined` once it can. */
export const useAllowlistChangeBlock = (
  policies: readonly Policy[],
  allowlist: ActiveAllowlistPolicy,
): AllowlistChangeBlock | undefined => {
  const now = usePoliciesClock()
  const { enforcement } = allowlist
  const queue = useQueuedGuardTransactions(
    allowlist.safe,
    isEditable(allowlist) && enforcement.via === 'guard' ? enforcement.guardAddress : undefined,
  )

  return useMemo(() => resolveChangeBlock(policies, allowlist, queue, now), [policies, allowlist, queue, now])
}

const NO_SAFE: PolicySafe = { chainId: '', address: '' }

/** Why a first allowlist can't be set up on the Safe now; without a target no queue is read. */
export const useAllowlistSetupBlock = (target: PolicyGuardTarget | undefined): AllowlistChangeBlock | undefined => {
  const { transactions, unknown } = useQueuedGuardTransactions(
    target ? { chainId: target.chainId, address: target.safeAddress } : NO_SAFE,
    target && getPolicyGuardAddress(target.chainId),
  )

  return transactions.some(({ setsGuard }) => setsGuard) ? { reason: 'guard-queued' } : unknown && { reason: unknown }
}
