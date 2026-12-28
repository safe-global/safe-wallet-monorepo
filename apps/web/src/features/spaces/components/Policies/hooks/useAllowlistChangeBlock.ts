import { useMemo } from 'react'
import {
  isActiveAllowlistPolicy,
  isSamePolicySafe,
  type Policy,
  type PolicySafe,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import type { PolicyGuardTarget } from '@/features/policy-guard/public/types'
import type { ActiveAllowlistPolicy, AllowlistChangeBlock } from '../AllowlistDrawer/resolveState'
import { isEditable, isPartlyEnabled } from '../RecipientAllowlistFlow/utils/existingAllowlists'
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
  { transactions, unknown }: QueuedGuardTransactions,
  nowMs: number,
): AllowlistChangeBlock | undefined => {
  // In the module slot only, the guard checks no owner transaction, so it refuses no queued guard setter
  const queued = transactions.find(({ setsGuard }) => !setsGuard || allowlist.missingGuardSlot !== 'transaction')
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

/** The guard that a new change of the allowlist is requested on. */
const requestGuardOf = (allowlist: ActiveAllowlistPolicy | undefined): string | undefined =>
  allowlist && (isEditable(allowlist) || isPartlyEnabled(allowlist)) && allowlist.enforcement.via === 'guard'
    ? allowlist.enforcement.guardAddress
    : undefined

/** Why the Safe's allowlist can't be edited or removed now; `undefined` once it can, or without an allowlist. */
export const useAllowlistChangeBlock = (
  policies: readonly Policy[],
  allowlist: ActiveAllowlistPolicy | undefined,
): AllowlistChangeBlock | undefined => {
  const now = usePoliciesClock()
  const requestGuard = requestGuardOf(allowlist)
  const queue = useQueuedGuardTransactions(allowlist?.safe ?? NO_SAFE, requestGuard)

  return useMemo(() => {
    if (!allowlist) {
      return undefined
    }
    if (requestGuard) {
      return resolveChangeBlock(policies, allowlist, queue, now)
    }

    return hasChangeInProgress(policies, allowlist, now) ? { reason: 'requested' } : undefined
  }, [policies, allowlist, requestGuard, queue, now])
}

const isWaitingChange = (row: AllowlistRow, nowMs: number): boolean =>
  row.status === 'active' && !!row.scheduledChange && !isExpiredChange(row, nowMs)

/** The nonce that the apply or the cancel of the change takes over; unset when it takes the next free one. */
const reusedNonceOf = (policies: readonly Policy[], change: AllowlistRow): number | undefined => {
  const queued = isQueuedApply(change) ? change : findCancelRow(policies, change)

  return queued?.status === 'pending' ? queued.nonce : undefined
}

/** In the module slot only, the guard checks no owner transaction, so it refuses no queued guard setter. */
const isGuardOnlyInModuleSlot = (policies: readonly Policy[], safe: PolicySafe): boolean =>
  policies.some(
    (policy) =>
      isActiveAllowlistPolicy(policy) &&
      isSamePolicySafe(policy.safe, safe) &&
      policy.missingGuardSlot === 'transaction',
  )

/** The guard that refuses a queued guard setter ahead of the change's apply or cancel; a setup has no rules in force. */
const setterRefusingGuardOf = (policies: readonly Policy[], change: AllowlistRow): string | undefined =>
  changeOperationOf(change) !== 'create' &&
  change.enforcement.via === 'guard' &&
  !isGuardOnlyInModuleSlot(policies, change.safe)
    ? change.enforcement.guardAddress
    : undefined

/** Why the row's change can't be applied or cancelled now: everything behind a refused transaction is stuck. */
export const useStuckChangeBlock = (
  policies: readonly Policy[],
  change: AllowlistRow,
): AllowlistChangeBlock | undefined => {
  const now = usePoliciesClock()
  const isWaiting = isWaitingChange(change, now)
  const refusingGuard = setterRefusingGuardOf(policies, change)
  const { transactions, unknown } = useQueuedGuardTransactions(
    change.safe,
    isWaiting || isQueuedApply(change) ? refusingGuard : undefined,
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
