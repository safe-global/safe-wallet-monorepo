import {
  isAllowlistPolicy,
  isSamePolicySafe,
  type AllowlistScheduledChange,
  type PendingAllowlistPolicy,
  type Policy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import {
  ALLOWLIST_STATUS,
  APPLIED_TOOLTIP,
  AWAITING_EXECUTION_TOOLTIP,
  CANCELLED_TOOLTIP,
  DELETED_TOOLTIP,
  EXPIRED_TOOLTIP,
  FAILED_TOOLTIP,
  GUARD_REMOVAL_TOOLTIP,
  PROCESSING_TOOLTIP,
  REJECTED_TOOLTIP,
  REPLACED_TOOLTIP,
  SIGNING_EXPIRED_TOOLTIP,
  awaitingSignaturesTooltip,
  executeByTooltip,
  formatAllowlistStatus,
  inDelayTooltip,
  readyToApplyTooltip,
  type AllowlistChange,
  type AllowlistSignatures,
  type AllowlistState,
  type AllowlistStatusBadge,
} from '@safe-global/views/features/spaces/components/Policies/allowlistStatus'
import type {
  AllowlistTxOutcome,
  ApplyStage,
} from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'

export type AllowlistRow = Extract<Policy, { type: 'allowlist' }>

type ChangeStates = Record<
  'pending' | 'readyToExecute' | 'inDelay' | 'readyToApply' | 'applyPending' | 'applyReadyToExecute' | 'expired',
  AllowlistState
>

// A first allowlist requested on a guard that is already on is a change to its rules, like an edit.
const CHANGE_STATES: Record<'edit' | 'removal', ChangeStates> = {
  edit: {
    pending: 'edit-pending',
    readyToExecute: 'edit-ready-to-execute',
    inDelay: 'edit-in-delay',
    readyToApply: 'edit-ready-to-apply',
    applyPending: 'edit-apply-pending',
    applyReadyToExecute: 'edit-apply-ready-to-execute',
    expired: 'edit-expired',
  },
  removal: {
    pending: 'removal-pending',
    readyToExecute: 'removal-ready-to-execute',
    inDelay: 'removal-in-delay',
    readyToApply: 'removal-ready-to-apply',
    applyPending: 'removal-apply-pending',
    applyReadyToExecute: 'removal-apply-ready-to-execute',
    expired: 'removal-expired',
  },
}

const delayedChangeOf = (operation: PendingAllowlistPolicy['operation']): 'edit' | 'removal' =>
  operation === 'remove' ? 'removal' : 'edit'

const changeStatesOf = (operation: PendingAllowlistPolicy['operation']): ChangeStates =>
  CHANGE_STATES[delayedChangeOf(operation)]

const isFullySigned = (policy: PendingAllowlistPolicy): boolean =>
  policy.confirmationsSubmitted >= policy.confirmationsRequired

/** A queued request or apply whose window has closed: it can no longer be signed or executed. */
export const isQueuedTxExpired = (policy: AllowlistRow, nowMs: number): boolean =>
  policy.status === 'pending' &&
  !policy.appliesOnExecution &&
  policy.step !== 'remove-guard' &&
  policy.expiresAt !== undefined &&
  policy.expiresAt * 1_000 <= nowMs

const resolveQueued = (policy: PendingAllowlistPolicy, nowMs: number): AllowlistState => {
  const isSigned = isFullySigned(policy)
  if (policy.appliesOnExecution) return isSigned ? 'setup-ready-to-execute' : 'setup-pending'
  if (policy.step === 'remove-guard') return isSigned ? 'guard-removal-ready-to-execute' : 'guard-removal-pending'

  const states = changeStatesOf(policy.operation)
  if (isQueuedTxExpired(policy, nowMs)) return states.expired
  if (policy.step === 'apply') return isSigned ? states.applyReadyToExecute : states.applyPending

  return isSigned ? states.readyToExecute : states.pending
}

/** Whether a requested change waits out the delay, can be applied, or has expired. */
export const getApplyStage = (
  { appliesAt, expiresAt }: Pick<AllowlistScheduledChange, 'appliesAt' | 'expiresAt'>,
  nowMs: number,
): ApplyStage => {
  if (expiresAt !== undefined && expiresAt * 1_000 <= nowMs) return 'expired'

  return appliesAt * 1_000 <= nowMs ? 'ready' : 'waiting'
}

const resolveScheduled = (change: AllowlistScheduledChange, nowMs: number): AllowlistState => {
  if (change.closedAs) return change.closedAs
  const states = changeStatesOf(change.operation)
  const stage = getApplyStage(change, nowMs)
  if (stage === 'expired') return states.expired

  return stage === 'ready' ? states.readyToApply : states.inDelay
}

/** Which state the allowlist is in, as far as its row tells. */
export const resolveAllowlistState = (policy: AllowlistRow, nowMs: number): AllowlistState => {
  if (policy.status === 'activating') return 'processing'
  if (policy.status === 'failed') return policy.closedAs ?? 'failed'
  if (policy.status !== 'active') return resolveQueued(policy, nowMs)
  if (policy.awaitingGuardRemoval) return 'guard-removal-pending'
  if (policy.scheduledChange) return resolveScheduled(policy.scheduledChange, nowMs)

  return policy.enabled ? 'active' : 'unenforced'
}

/** The change a queued, executing or requested transaction makes; unset while the allowlist is in none. */
export const resolveAllowlistChange = (policy: AllowlistRow): AllowlistChange | undefined => {
  if (policy.status === 'active') {
    if (policy.awaitingGuardRemoval) return 'guard-removal'
    return policy.scheduledChange && delayedChangeOf(policy.scheduledChange.operation)
  }
  if (policy.appliesOnExecution) return 'setup'
  if (policy.step === 'remove-guard') return 'guard-removal'

  return delayedChangeOf(policy.operation)
}

const CLOSED_STATES: ReadonlySet<AllowlistState> = new Set<AllowlistState>([
  'applied',
  'cancelled',
  'edit-expired',
  'removal-expired',
  'failed',
  'replaced',
  'rejected',
  'deleted',
])

/**
 * A request row that ended, or one on a guard the Safe no longer has: it stays as a record and waits for nothing, so it
 * holds no change in progress.
 */
export const isClosedAllowlistRow = (policy: AllowlistRow, nowMs: number): boolean =>
  !!policy.onFormerGuard || CLOSED_STATES.has(resolveAllowlistState(policy, nowMs))

/** Another row of the Safe holds a change that is still open, so no other change can be requested yet. */
export const hasOpenAllowlistChange = (policies: readonly Policy[], row: AllowlistRow, nowMs: number): boolean =>
  policies.some(
    (other) =>
      isAllowlistPolicy(other) &&
      other.id !== row.id &&
      isSamePolicySafe(other.safe, row.safe) &&
      resolveAllowlistChange(other) !== undefined &&
      !isClosedAllowlistRow(other, nowMs),
  )

// Executed reads Processing until CGW serves it; the others can never execute, so they close the row.
const OUTCOME_STATUS: Record<AllowlistTxOutcome, 'activating' | 'failed' | undefined> = {
  executed: 'activating',
  failed: 'failed',
  replaced: 'failed',
  rejected: 'failed',
  deleted: 'failed',
  // The row's own expiresAt tells it.
  expired: undefined,
}

/** The row as its transaction's outcome leaves it. */
export const applyTxOutcome = (
  policy: PendingAllowlistPolicy,
  outcome: AllowlistTxOutcome | undefined,
): PendingAllowlistPolicy => {
  const status = outcome && OUTCOME_STATUS[outcome]
  if (!status) return policy
  const closedAs = outcome === 'replaced' || outcome === 'rejected' || outcome === 'deleted' ? outcome : policy.closedAs

  return status === policy.status && closedAs === policy.closedAs ? policy : { ...policy, status, closedAs }
}

/** How the row's transaction closed. `failureReason`, read from the transaction, only says why a failed one failed. */
export const getAllowlistOutcome = (
  policy: AllowlistRow,
  nowMs: number,
  failureReason?: Extract<AllowlistTxOutcome, 'replaced' | 'deleted'>,
): AllowlistTxOutcome | undefined => {
  if (policy.status === 'activating') return 'executed'
  if (policy.status === 'failed') return failureReason ?? policy.closedAs ?? 'failed'

  return isQueuedTxExpired(policy, nowMs) ? 'expired' : undefined
}

const getQueuedTooltip = (policy: PendingAllowlistPolicy, state: AllowlistState): string => {
  if (state === 'edit-expired' || state === 'removal-expired') return SIGNING_EXPIRED_TOOLTIP

  const waitingFor = isFullySigned(policy)
    ? AWAITING_EXECUTION_TOOLTIP
    : awaitingSignaturesTooltip({ signed: policy.confirmationsSubmitted, required: policy.confirmationsRequired })
  if (policy.step === 'apply' && policy.expiresAt !== undefined) {
    return `${waitingFor} ${executeByTooltip(policy.expiresAt)}`
  }

  return waitingFor
}

const CLOSED_TOOLTIP: Partial<Record<AllowlistState, string>> = {
  processing: PROCESSING_TOOLTIP,
  failed: FAILED_TOOLTIP,
  applied: APPLIED_TOOLTIP,
  cancelled: CANCELLED_TOOLTIP,
  replaced: REPLACED_TOOLTIP,
  rejected: REJECTED_TOOLTIP,
  deleted: DELETED_TOOLTIP,
}

const getTooltip = (policy: AllowlistRow, state: AllowlistState, nowMs: number): string | undefined => {
  const closedTooltip = CLOSED_TOOLTIP[state]
  if (closedTooltip) return closedTooltip
  if (policy.status === 'pending') return getQueuedTooltip(policy, state)
  if (policy.status !== 'active') return undefined
  if (state === 'guard-removal-pending') return GUARD_REMOVAL_TOOLTIP

  const change = policy.scheduledChange
  if (!change) return undefined
  if (state === 'edit-expired' || state === 'removal-expired') return EXPIRED_TOOLTIP
  if (state === 'edit-ready-to-apply' || state === 'removal-ready-to-apply') {
    return readyToApplyTooltip(change.expiresAt)
  }

  return inDelayTooltip(change.appliesAt, change.expiresAt, nowMs)
}

/**
 * The allowlist's status: the one source for the table and the panel, which both read it through
 * `useAllowlistStatus`. `threshold` gives the guard removal that no transaction holds yet the number of signatures it
 * will need.
 */
export const getAllowlistStatus = (policy: AllowlistRow, nowMs: number, threshold?: number): AllowlistStatusBadge => {
  const state = resolveAllowlistState(policy, nowMs)
  let signatures: AllowlistSignatures | undefined
  if (policy.status === 'pending') {
    signatures = { signed: policy.confirmationsSubmitted, required: policy.confirmationsRequired }
  } else if (state === 'guard-removal-pending' && threshold !== undefined) {
    signatures = { signed: 0, required: threshold }
  }

  return {
    state,
    change: resolveAllowlistChange(policy),
    label: formatAllowlistStatus(state, signatures),
    variant: ALLOWLIST_STATUS[state].variant,
    tooltip: getTooltip(policy, state, nowMs),
  }
}
