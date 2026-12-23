import {
  isAllowlistPolicy,
  isSamePolicySafe,
  type Policy,
  type PolicySafe,
} from '@safe-global/views/features/spaces/components/Policies/types'
import type {
  SafeAccountEntry,
  SafeAccountIneligibility,
} from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/types'
import type { ActiveAllowlistPolicy } from '../../AllowlistDrawer/resolveState'
import { flattenSafeAccounts, groupSafeAccounts } from '../../SafeAccountSelector/utils'
import { hasChangeInProgress, type AllowlistRow } from '../../utils/allowlistStatus'

/** The state in which the allowlist's panel offers Edit, as long as no change is under way beside it. */
export const isEditable = (policy: AllowlistRow): policy is ActiveAllowlistPolicy =>
  policy.status === 'active' &&
  policy.enabled &&
  policy.enforcement.via === 'guard' &&
  !policy.scheduledChange &&
  !policy.awaitingGuardRemoval

/** A first setup that is not in force yet: queued, executed but not indexed, or waiting out the guard's delay. */
const isWaitingSetup = (policy: AllowlistRow): boolean =>
  policy.status === 'active'
    ? policy.scheduledChange?.operation === 'create'
    : policy.operation === 'create' && policy.status !== 'failed'

/** Its guard is not in the transaction slot, a case the spec leaves open: the setup keeps handling it as it did. */
const isUnenforced = (policy: AllowlistRow): boolean =>
  policy.status === 'active' && !policy.enabled && !policy.scheduledChange && !policy.awaitingGuardRemoval

/** A failed first setup left no allowlist behind. */
const isLeftover = (policy: AllowlistRow): boolean => policy.status === 'failed' && policy.operation === 'create'

const allowlistsOf = (policies: readonly Policy[], safe: PolicySafe): AllowlistRow[] =>
  policies.filter(
    (policy): policy is AllowlistRow =>
      isAllowlistPolicy(policy) && isSamePolicySafe(policy.safe, safe) && !isLeftover(policy),
  )

/** The Safe's allowlist when it can be edited now: a setup on that Safe becomes its edit. */
export const findEditableAllowlist = (
  policies: readonly Policy[],
  safe: PolicySafe,
  nowMs: number,
): ActiveAllowlistPolicy | undefined => {
  const rows = allowlistsOf(policies, safe)
  const allowlist = rows.find(isEditable)
  return allowlist && !hasChangeInProgress(rows, allowlist, nowMs) ? allowlist : undefined
}

/** Why the setup can't take the Safe: it has an allowlist that is not in force yet, or one that can't be edited now. */
export const getExistingAllowlistReason = (
  policies: readonly Policy[],
  safe: PolicySafe,
  nowMs: number,
): SafeAccountIneligibility | undefined => {
  const rows = allowlistsOf(policies, safe)
  if (rows.length === 0 || findEditableAllowlist(policies, safe, nowMs)) {
    return undefined
  }
  if (rows.some(isWaitingSetup)) {
    return 'allowlist-setup-pending'
  }
  if (rows.every(isUnenforced)) {
    return undefined
  }
  return 'allowlist-change-pending'
}

/** Disables every Safe that already has an allowlist the setup can't open as an edit; a reason it has is kept. */
export const markExistingAllowlists = (
  entries: readonly SafeAccountEntry[],
  policies: readonly Policy[],
  nowMs: number,
): SafeAccountEntry[] =>
  groupSafeAccounts(
    flattenSafeAccounts([...entries]).map((option) => {
      if (option.ineligibleReason) {
        return option
      }
      const reason = getExistingAllowlistReason(policies, { chainId: option.chainId, address: option.address }, nowMs)
      return reason ? { ...option, ineligibleReason: reason } : option
    }),
  )
