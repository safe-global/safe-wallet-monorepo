import {
  isAllowlistPolicy,
  isSamePolicySafe,
  type AllowlistScheduledChange,
  type PendingAllowlistPolicy,
  type Policy,
  type QueuedAllowlistPolicy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import {
  ALLOWLIST_STATUS,
  AWAITING_EXECUTION_TOOLTIP,
  CANCEL_AWAITING_EXECUTION_TOOLTIP,
  CANCEL_PROCESSING_TOOLTIP,
  EXPIRED_TOOLTIP,
  FAILED_TOOLTIP,
  guardRemovalTooltip,
  PROCESSING_TOOLTIP,
  SIGNING_EXPIRED_TOOLTIP,
  awaitingSignaturesTooltip,
  cancelAwaitingSignaturesTooltip,
  executeByTooltip,
  formatAllowlistStatus,
  inDelayTooltip,
  missingGuardSlotTooltip,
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
import { findCancelledChange, isCancelRow, type AllowlistCancelRow } from './allowlistCancel'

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

export const delayedChangeOf = (operation: PendingAllowlistPolicy['operation']): 'edit' | 'removal' =>
  operation === 'remove' ? 'removal' : 'edit'

const CANCEL_CHANGE = { edit: 'cancel-edit', removal: 'cancel-removal' } as const

export const cancellableChangeOf = (operation: PendingAllowlistPolicy['operation']): 'edit' | 'removal' | undefined =>
  operation === 'create' ? undefined : delayedChangeOf(operation)

const changeStatesOf = (operation: PendingAllowlistPolicy['operation']): ChangeStates =>
  CHANGE_STATES[delayedChangeOf(operation)]

export const isFullySigned = (policy: PendingAllowlistPolicy): boolean =>
  policy.confirmationsSubmitted >= policy.confirmationsRequired

export const isQueuedApply = (policy: AllowlistRow): policy is QueuedAllowlistPolicy =>
  policy.status === 'pending' && policy.step === 'apply'

/** A queued request or apply whose window has closed: it can no longer be signed or executed. */
export const isQueuedTxExpired = (policy: AllowlistRow, nowMs: number): boolean =>
  policy.status === 'pending' &&
  !policy.appliesOnExecution &&
  policy.step !== 'remove-guard' &&
  policy.expiresAt !== undefined &&
  policy.expiresAt * 1_000 <= nowMs

const bySignatures = (
  policy: PendingAllowlistPolicy,
  pending: AllowlistState,
  ready: AllowlistState,
): AllowlistState => (isFullySigned(policy) ? ready : pending)

const resolveQueued = (policy: PendingAllowlistPolicy, nowMs: number): AllowlistState => {
  if (policy.appliesOnExecution) {
    return bySignatures(policy, 'setup-pending', 'setup-ready-to-execute')
  }
  if (policy.step === 'remove-guard') {
    return bySignatures(policy, 'guard-removal-pending', 'guard-removal-ready-to-execute')
  }
  if (policy.step === 'cancel') {
    return bySignatures(policy, 'cancel-pending', 'cancel-ready-to-execute')
  }

  const states = changeStatesOf(policy.operation)
  if (isQueuedTxExpired(policy, nowMs)) {
    return states.expired
  }
  if (policy.step === 'apply') {
    return bySignatures(policy, states.applyPending, states.applyReadyToExecute)
  }

  return bySignatures(policy, states.pending, states.readyToExecute)
}

/** Whether a requested change waits out the delay, can be applied, or has expired. */
export const getApplyStage = (
  { appliesAt, expiresAt }: Pick<AllowlistScheduledChange, 'appliesAt' | 'expiresAt'>,
  nowMs: number,
): ApplyStage => {
  if (expiresAt !== undefined && expiresAt * 1_000 <= nowMs) {
    return 'expired'
  }

  return appliesAt * 1_000 <= nowMs ? 'ready' : 'waiting'
}

const resolveScheduled = (change: AllowlistScheduledChange, nowMs: number) => {
  const states = changeStatesOf(change.operation)
  const stage = getApplyStage(change, nowMs)
  if (stage === 'expired') {
    return states.expired
  }

  return stage === 'ready' ? states.readyToApply : states.inDelay
}

/** Which state the allowlist is in, as far as its row tells. */
export const resolveAllowlistState = (policy: AllowlistRow, nowMs: number): AllowlistState => {
  if (policy.status === 'activating') {
    return 'processing'
  }
  if (policy.status === 'failed') {
    return 'failed'
  }
  if (policy.status !== 'active') {
    return resolveQueued(policy, nowMs)
  }
  if (policy.awaitingGuardRemoval) {
    return 'guard-removal-pending'
  }
  if (policy.scheduledChange) {
    return resolveScheduled(policy.scheduledChange, nowMs)
  }

  if (policy.enabled) {
    return 'active'
  }

  // In one slot, the guard still checks the transactions that go through that slot
  return policy.missingGuardSlot ? 'partly-enforced' : 'unenforced'
}

const isExpiredState = (state: AllowlistState): boolean => state === 'edit-expired' || state === 'removal-expired'

/** Whether the row shows a change that can never be applied any more. */
export const isExpiredChange = (policy: AllowlistRow, nowMs: number): boolean =>
  isExpiredState(resolveAllowlistState(policy, nowMs))

/** Whether another change of the Safe's allowlist is under way; an expired one and its cancel block nothing. */
export const hasChangeInProgress = (
  policies: readonly Policy[],
  inForce: Pick<Policy, 'id' | 'safe'>,
  nowMs: number,
): boolean =>
  policies.some((other) => {
    if (!isAllowlistPolicy(other) || other.id === inForce.id || !isSamePolicySafe(other.safe, inForce.safe)) {
      return false
    }
    const change = isCancelRow(other) ? findCancelledChange(policies, other) : other

    return !change || !isExpiredChange(change, nowMs)
  })

/** The rows of the changes to the Safe's allowlist, which stand beside the row of the rules in force. */
export const changeRowsBeside = (policies: readonly Policy[], inForce: Pick<Policy, 'id' | 'safe'>): AllowlistRow[] =>
  policies.filter(
    (other): other is AllowlistRow =>
      isAllowlistPolicy(other) && other.id !== inForce.id && isSamePolicySafe(other.safe, inForce.safe),
  )

/** The row that a new change would collide with: a change that has not expired, or any cancel that can still execute. */
export const findCollidingRow = (
  policies: readonly Policy[],
  inForce: Pick<Policy, 'id' | 'safe'>,
  nowMs: number,
): AllowlistRow | undefined =>
  changeRowsBeside(policies, inForce).find((row) =>
    isCancelRow(row) ? row.status !== 'failed' : !isExpiredChange(row, nowMs),
  )

/** The change a queued, executing or requested transaction makes; unset while the allowlist is in none. */
export const resolveAllowlistChange = (policy: AllowlistRow): AllowlistChange | undefined => {
  if (policy.status === 'active') {
    if (policy.awaitingGuardRemoval) {
      return 'guard-removal'
    }
    return policy.scheduledChange && delayedChangeOf(policy.scheduledChange.operation)
  }
  if (policy.appliesOnExecution) {
    return 'setup'
  }
  if (policy.step === 'remove-guard') {
    return 'guard-removal'
  }

  const change = delayedChangeOf(policy.operation)
  return policy.step === 'cancel' ? CANCEL_CHANGE[change] : change
}

// Executed reads Processing until CGW serves it; replaced and deleted can never execute, so they read Failed.
const OUTCOME_STATUS: Record<AllowlistTxOutcome, 'activating' | 'failed' | undefined> = {
  executed: 'activating',
  failed: 'failed',
  replaced: 'failed',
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

  return status && status !== policy.status ? { ...policy, status } : policy
}

/** How the row's transaction closed. `failureReason`, read from the transaction, only says why a failed one failed. */
export const getAllowlistOutcome = (
  policy: AllowlistRow,
  nowMs: number,
  failureReason?: Extract<AllowlistTxOutcome, 'replaced' | 'deleted'>,
): AllowlistTxOutcome | undefined => {
  if (policy.status === 'activating') {
    return 'executed'
  }
  if (policy.status === 'failed') {
    return failureReason ?? 'failed'
  }

  return isQueuedTxExpired(policy, nowMs) ? 'expired' : undefined
}

const getQueuedTooltip = (policy: PendingAllowlistPolicy, state: AllowlistState): string => {
  if (isExpiredState(state)) {
    return SIGNING_EXPIRED_TOOLTIP
  }

  const waitingFor = isFullySigned(policy)
    ? AWAITING_EXECUTION_TOOLTIP
    : awaitingSignaturesTooltip({ signed: policy.confirmationsSubmitted, required: policy.confirmationsRequired })
  if (policy.step === 'apply' && policy.expiresAt !== undefined) {
    return `${waitingFor} ${executeByTooltip(policy.expiresAt)}`
  }

  return waitingFor
}

const getCancelTooltip = (policy: AllowlistCancelRow, state: AllowlistState): string => {
  if (state === 'processing') {
    return CANCEL_PROCESSING_TOOLTIP
  }
  if (state === 'failed') {
    return FAILED_TOOLTIP
  }

  return isFullySigned(policy)
    ? CANCEL_AWAITING_EXECUTION_TOOLTIP
    : cancelAwaitingSignaturesTooltip({ signed: policy.confirmationsSubmitted, required: policy.confirmationsRequired })
}

const getScheduledTooltip = (change: AllowlistScheduledChange, state: AllowlistState, nowMs: number): string => {
  if (isExpiredState(state)) {
    return EXPIRED_TOOLTIP
  }
  if (state === 'edit-ready-to-apply' || state === 'removal-ready-to-apply') {
    return readyToApplyTooltip(change.expiresAt)
  }

  return inDelayTooltip(change.appliesAt, change.expiresAt, nowMs)
}

const getActiveTooltip = (
  policy: Extract<AllowlistRow, { status: 'active' }>,
  state: AllowlistState,
  nowMs: number,
): string | undefined => {
  if (state === 'guard-removal-pending') {
    return guardRemovalTooltip(policy.missingGuardSlot)
  }
  if (state === 'unenforced' || state === 'partly-enforced') {
    return policy.missingGuardSlot && missingGuardSlotTooltip(policy.missingGuardSlot)
  }

  return policy.scheduledChange && getScheduledTooltip(policy.scheduledChange, state, nowMs)
}

const getTooltip = (policy: AllowlistRow, state: AllowlistState, nowMs: number): string | undefined => {
  if (isCancelRow(policy)) {
    return getCancelTooltip(policy, state)
  }
  if (state === 'processing') {
    return PROCESSING_TOOLTIP
  }
  if (state === 'failed') {
    return FAILED_TOOLTIP
  }
  if (policy.status === 'pending') {
    return getQueuedTooltip(policy, state)
  }
  if (policy.status !== 'active') {
    return undefined
  }

  return getActiveTooltip(policy, state, nowMs)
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
