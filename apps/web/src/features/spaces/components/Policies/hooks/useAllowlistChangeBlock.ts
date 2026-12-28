import { useMemo } from 'react'
import type { Policy, PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import type { PolicyGuardTarget } from '@/features/policy-guard/public/types'
import type { ActiveAllowlistPolicy, AllowlistChangeBlock } from '../AllowlistDrawer/resolveState'
import { isEditable } from '../RecipientAllowlistFlow/utils/existingAllowlists'
import { changeOperationOf, changeRootOf, findCancelRow } from '../utils/allowlistCancel'
import {
  changeRowsBeside,
  findCollidingRow,
  hasChangeInProgress,
  isExpiredChange,
  isQueuedApply,
  type AllowlistRow,
} from '../utils/allowlistStatus'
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

  const row = findCollidingRow(policies, allowlist, nowMs)
  if (row) {
    return row.status === 'pending' ? { reason: 'queued', row } : { reason: 'requested' }
  }

  return unknown && { reason: unknown }
}

const NO_SAFE: PolicySafe = { chainId: '', address: '' }

const refusingGuardOf = (allowlist: ActiveAllowlistPolicy): string | undefined =>
  isEditable(allowlist) && allowlist.enforcement.via === 'guard' ? allowlist.enforcement.guardAddress : undefined

/** Why the Safe's allowlist can't be edited or removed now; `undefined` once it can. */
export const useAllowlistChangeBlock = (
  policies: readonly Policy[],
  allowlist: ActiveAllowlistPolicy,
): AllowlistChangeBlock | undefined => {
  const now = usePoliciesClock()
  const refusingGuard = refusingGuardOf(allowlist)
  const queue = useQueuedGuardTransactions(allowlist.safe, refusingGuard)

  return useMemo(() => {
    if (refusingGuard) {
      return resolveChangeBlock(policies, allowlist, queue, now)
    }

    return hasChangeInProgress(policies, allowlist, now) ? { reason: 'requested' } : undefined
  }, [policies, allowlist, refusingGuard, queue, now])
}

const isWaitingChange = (row: AllowlistRow, nowMs: number): boolean =>
  row.status === 'active' && !!row.scheduledChange && !isExpiredChange(row, nowMs)

/** The nonce that the apply or the cancel of the change takes over; unset when it takes the next free one. */
const reusedNonceOf = (policies: readonly Policy[], change: AllowlistRow): number | undefined => {
  const queued = isQueuedApply(change) ? change : findCancelRow(policies, change)

  return queued?.status === 'pending' ? queued.nonce : undefined
}

/**
 * Why the row's change can't be applied or cancelled now: while rules are in force the guard refuses a queued call
 * that sets a guard, so everything behind it is stuck. A setup has no rules in force yet.
 */
export const useStuckChangeBlock = (
  policies: readonly Policy[],
  change: AllowlistRow,
): AllowlistChangeBlock | undefined => {
  const now = usePoliciesClock()
  const isWaiting = isWaitingChange(change, now)
  const { enforcement } = change
  const canGetStuck = (isWaiting || isQueuedApply(change)) && changeOperationOf(change) !== 'create'
  const { transactions, unknown } = useQueuedGuardTransactions(
    change.safe,
    canGetStuck && enforcement.via === 'guard' ? enforcement.guardAddress : undefined,
  )
  const reusedNonce = reusedNonceOf(policies, change)

  if (transactions.some(({ setsGuard, nonce }) => setsGuard && nonce < (reusedNonce ?? Infinity))) {
    return { reason: 'guard-queued' }
  }

  return isWaiting && unknown ? { reason: unknown } : undefined
}

/** Why a first allowlist can't be set up on the Safe now; without a target no queue is read. */
export const useAllowlistSetupBlock = (target: PolicyGuardTarget | undefined): AllowlistChangeBlock | undefined => {
  const { transactions, unknown } = useQueuedGuardTransactions(
    target ? { chainId: target.chainId, address: target.safeAddress } : NO_SAFE,
    target && getPolicyGuardAddress(target.chainId),
  )

  return transactions.some(({ setsGuard }) => setsGuard) ? { reason: 'guard-queued' } : unknown && { reason: unknown }
}
