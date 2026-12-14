import type {
  AllowlistPolicy,
  AllowlistScheduledChange,
  PendingAllowlistPolicy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import type {
  ActiveDrawerState,
  ClosedDrawerState,
  PendingDrawerState,
  Viewer,
} from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/resolveState'
import {
  CONNECT_TO_SIGN_LINE,
  connectHelper,
  executeLine,
  signedAndWaitingLine,
  signAndExecuteLine,
} from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/messages'
import {
  APPLIED_ON_EXECUTION_LINE,
  CHANGE_IN_PROGRESS_HELPER,
  EDIT_CONNECT_HELPER,
  LOWER_NONCE_HELPER,
  NOT_A_SIGNER_EDIT_HELPER,
  OUTCOME_TITLE,
  PENDING_BANNER_TITLE,
  APPLY_CONNECT_HELPER,
  APPLY_NOT_A_SIGNER_HELPER,
  APPLY_EXECUTED_LINE,
  APPLY_SIGNER_HELPER,
  REQUEST_AGAIN_HELPER,
  SETTLED_REQUEST_TITLE,
  GUARD_REMOVAL_BANNER_LINE,
  GUARD_REMOVAL_BANNER_TITLE,
  GUARD_REMOVAL_PENDING_BANNER_TITLE,
  GUARD_REMOVED_LINE,
  REMOVE_GUARD_CONNECT_HELPER,
  REMOVE_GUARD_NOT_A_SIGNER_HELPER,
  UNENFORCED_BANNER_LINE,
  UNENFORCED_BANNER_TITLE,
  lowerNonceLine,
  outcomeLine,
  type AllowlistTxOutcome,
} from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import { POLICY_CHANGE_DELAY } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { getAllowlistOutcome, getApplyStage } from '../utils/allowlistStatus'

/** The request executed and waits out the guard's delay: the apply button stays disabled until then. */
export type ScheduledDrawerState = {
  kind: 'scheduled'
  operation: AllowlistScheduledChange['operation']
  action: 'apply-later'
  disabled: true
}

/** The delay is over: `applyConfiguration` can be proposed until the apply window closes. */
export type ReadyToApplyDrawerState = {
  kind: 'ready-to-apply'
  operation: AllowlistScheduledChange['operation']
  action: 'apply' | 'connect'
  disabled: boolean
  helper?: string
}

/** The apply window closed: the requested root can no longer be applied, only requested again. */
export type ExpiredRequestDrawerState = {
  kind: 'expired-request'
  operation: AllowlistScheduledChange['operation']
  action: 'request-again'
  helper: string
}

/** The request executed and its change was then applied or cancelled; the row stays as its record. */
export type SettledRequestDrawerState = {
  kind: 'settled-request'
  operation: AllowlistScheduledChange['operation']
  action: 'none' | 'request-again'
  bannerTitle: string
  helper?: string
}

/** A queued transaction that can no longer execute; a request that never ran can be requested again. */
export type AllowlistClosedDrawerState = Omit<ClosedDrawerState, 'action'> & {
  action: 'none' | 'request-again'
  helper?: string
}

/** An applied removal left no rule: the guard only lets the transaction through that takes it off. */
export type RemoveGuardDrawerState = {
  kind: 'remove-guard'
  action: 'remove-guard' | 'connect'
  disabled: boolean
  helper?: string
  bannerTitle: string
  bannerLine2: string
}

/** The guard is not in both slots. No flow can put it back yet, so there is nothing to offer. */
// TODO(WA-3964): add a partly enforced state, with its own copy and a "Turn on guard" action.
export type UnenforcedAllowlistDrawerState = {
  kind: 'unenforced'
  action: 'none'
  bannerTitle: string
  bannerLine2: string
}

/** Whether a lower-nonce transaction must execute first; `loading` and `failed` while the Safe's nonce is unknown. */
export type LowerNonceCheck = boolean | 'loading' | 'failed'

/** Every signature is in, but a lower-nonce transaction in the Safe's queue has to execute first, or may have to. */
export type AllowlistPendingDrawerState = PendingDrawerState & {
  waitsForLowerNonce?: true
  nonceUnknown?: Exclude<LowerNonceCheck, boolean>
}

export type AllowlistDrawerState =
  | ActiveDrawerState
  | AllowlistPendingDrawerState
  | AllowlistClosedDrawerState
  | ScheduledDrawerState
  | ReadyToApplyDrawerState
  | ExpiredRequestDrawerState
  | SettledRequestDrawerState
  | RemoveGuardDrawerState
  | UnenforcedAllowlistDrawerState

export type ActiveAllowlistPolicy = AllowlistPolicy & { status: 'active' }

export type AllowlistDrawerPolicy = ActiveAllowlistPolicy | PendingAllowlistPolicy

/** A wallet that is not a signer gets no reason until it is known whether it is a proposer. */
const reasonOnceKnown = (viewer: Viewer, reason: string): string | undefined =>
  viewer.isProposer === undefined ? undefined : reason

const resolveActive = (viewer: Viewer, isChangeInProgress: boolean): ActiveDrawerState => {
  if (isChangeInProgress) return { kind: 'active', action: 'manage', disabled: true, helper: CHANGE_IN_PROGRESS_HELPER }
  if (!viewer.address) return { kind: 'active', action: 'connect', disabled: false, helper: EDIT_CONNECT_HELPER }
  if (!viewer.isSigner && !viewer.isProposer) {
    return {
      kind: 'active',
      action: 'manage',
      disabled: true,
      helper: reasonOnceKnown(viewer, NOT_A_SIGNER_EDIT_HELPER),
    }
  }

  return { kind: 'active', action: 'manage', disabled: false }
}

const UNENFORCED_STATE: UnenforcedAllowlistDrawerState = {
  kind: 'unenforced',
  action: 'none',
  bannerTitle: UNENFORCED_BANNER_TITLE,
  bannerLine2: UNENFORCED_BANNER_LINE,
}

const resolveRemoveGuard = (viewer: Viewer): RemoveGuardDrawerState => {
  const base = {
    kind: 'remove-guard',
    bannerTitle: GUARD_REMOVAL_BANNER_TITLE,
    bannerLine2: GUARD_REMOVAL_BANNER_LINE,
  } as const

  if (!viewer.address) return { ...base, action: 'connect', disabled: false, helper: REMOVE_GUARD_CONNECT_HELPER }
  if (!viewer.isSigner && !viewer.isProposer) {
    return {
      ...base,
      action: 'remove-guard',
      disabled: true,
      helper: reasonOnceKnown(viewer, REMOVE_GUARD_NOT_A_SIGNER_HELPER),
    }
  }

  return { ...base, action: 'remove-guard', disabled: false, helper: APPLY_SIGNER_HELPER }
}

const resolveReadyToApply = (
  operation: AllowlistScheduledChange['operation'],
  viewer: Viewer,
): ReadyToApplyDrawerState => {
  const base = { kind: 'ready-to-apply', operation } as const

  if (!viewer.address) return { ...base, action: 'connect', disabled: false, helper: APPLY_CONNECT_HELPER }
  if (!viewer.isSigner && !viewer.isProposer) {
    return { ...base, action: 'apply', disabled: true, helper: reasonOnceKnown(viewer, APPLY_NOT_A_SIGNER_HELPER) }
  }

  return { ...base, action: 'apply', disabled: false, helper: APPLY_SIGNER_HELPER }
}

const resolveScheduled = (
  change: AllowlistScheduledChange,
  viewer: Viewer,
  nowMs: number,
): ScheduledDrawerState | ReadyToApplyDrawerState | ExpiredRequestDrawerState | SettledRequestDrawerState => {
  const { operation } = change
  if (change.closedAs === 'applied' || change.closedAs === 'removed') {
    return { kind: 'settled-request', operation, action: 'none', bannerTitle: SETTLED_REQUEST_TITLE[change.closedAs] }
  }
  if (change.closedAs === 'cancelled') {
    return {
      kind: 'settled-request',
      operation,
      action: 'request-again',
      bannerTitle: SETTLED_REQUEST_TITLE.cancelled,
      helper: REQUEST_AGAIN_HELPER[operation],
    }
  }
  const stage = getApplyStage(change, nowMs)
  if (stage === 'expired') {
    return { kind: 'expired-request', operation, action: 'request-again', helper: REQUEST_AGAIN_HELPER[operation] }
  }
  if (stage === 'ready') return resolveReadyToApply(operation, viewer)

  return { kind: 'scheduled', operation, action: 'apply-later', disabled: true }
}

const resolvePending = (
  policy: PendingAllowlistPolicy,
  viewer: Viewer,
  safeName: string,
  isBehindLowerNonce: LowerNonceCheck | undefined,
): AllowlistPendingDrawerState => {
  const isFullySigned = policy.confirmationsSubmitted >= policy.confirmationsRequired
  const waitsForLowerNonce = isFullySigned && isBehindLowerNonce === true
  const nonceUnknown =
    isFullySigned && typeof isBehindLowerNonce !== 'boolean' ? (isBehindLowerNonce ?? 'loading') : undefined
  const base = {
    kind: 'pending',
    operation: policy.operation,
    bannerTitle:
      policy.step === 'remove-guard' ? GUARD_REMOVAL_PENDING_BANNER_TITLE : PENDING_BANNER_TITLE[policy.operation],
    signed: policy.confirmationsSubmitted,
    required: policy.confirmationsRequired,
    ...(waitsForLowerNonce ? { waitsForLowerNonce } : {}),
    ...(nonceUnknown ? { nonceUnknown } : {}),
  } as const

  if (!viewer.address) {
    return {
      ...base,
      action: 'connect',
      bannerLine2: waitsForLowerNonce ? lowerNonceLine(safeName) : CONNECT_TO_SIGN_LINE,
      helper: connectHelper(safeName),
    }
  }

  // Anyone can execute a fully signed Safe transaction, so this outranks the signer checks below.
  if (isFullySigned) {
    if (waitsForLowerNonce) {
      return { ...base, action: 'review', bannerLine2: lowerNonceLine(safeName), helper: LOWER_NONCE_HELPER }
    }

    return nonceUnknown
      ? { ...base, action: 'review' }
      : { ...base, action: 'review', bannerLine2: executeLine(policy.operation) }
  }

  if (!viewer.isSigner) return { ...base, action: 'copy-link' }

  if (viewer.hasSigned === undefined) return { ...base, action: 'review' }

  if (viewer.hasSigned) {
    const missing = policy.confirmationsRequired - policy.confirmationsSubmitted

    return { ...base, action: 'copy-link', bannerLine2: signedAndWaitingLine(missing) }
  }

  return { ...base, action: 'review', bannerLine2: signAndExecuteLine(policy.operation) }
}

const executedLine = (policy: PendingAllowlistPolicy, changeDelay: string): string => {
  if (policy.appliesOnExecution) return APPLIED_ON_EXECUTION_LINE
  if (policy.step === 'apply') return APPLY_EXECUTED_LINE[policy.operation]
  if (policy.step === 'remove-guard') return GUARD_REMOVED_LINE

  return outcomeLine('executed', policy.operation, changeDelay)
}

// A deleted request is gone with its row, and an apply or a guard removal belongs to a request that is still open.
const canRequestAgain = (policy: PendingAllowlistPolicy, outcome: AllowlistTxOutcome): boolean =>
  (outcome === 'failed' || outcome === 'replaced' || outcome === 'rejected') &&
  (policy.step === undefined || policy.step === 'request')

const resolveClosed = (
  policy: PendingAllowlistPolicy,
  outcome: AllowlistTxOutcome,
  changeDelay: string,
): AllowlistClosedDrawerState => {
  const base = {
    kind: 'closed',
    operation: policy.operation,
    bannerTitle: OUTCOME_TITLE[outcome],
    bannerLine2:
      outcome === 'executed' ? executedLine(policy, changeDelay) : outcomeLine(outcome, policy.operation, changeDelay),
  } as const

  return canRequestAgain(policy, outcome)
    ? { ...base, action: 'request-again', helper: REQUEST_AGAIN_HELPER[policy.operation] }
    : { ...base, action: 'none' }
}

export const resolveAllowlistDrawerState = (
  policy: AllowlistDrawerPolicy,
  viewer: Viewer,
  safeName: string,
  outcome: AllowlistTxOutcome | undefined = getAllowlistOutcome(policy, Date.now()),
  nowMs: number = Date.now(),
  changeDelay: string = POLICY_CHANGE_DELAY,
  isBehindLowerNonce?: LowerNonceCheck,
  isChangeInProgress = false,
): AllowlistDrawerState => {
  if (policy.status !== 'active') {
    return outcome
      ? resolveClosed(policy, outcome, changeDelay)
      : resolvePending(policy, viewer, safeName, isBehindLowerNonce)
  }

  if (policy.awaitingGuardRemoval) return resolveRemoveGuard(viewer)
  if (policy.scheduledChange) return resolveScheduled(policy.scheduledChange, viewer, nowMs)

  return policy.enabled ? resolveActive(viewer, isChangeInProgress) : UNENFORCED_STATE
}
