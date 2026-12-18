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
  EXPIRED_HELPER,
  GUARD_REMOVAL_BANNER_LINE,
  GUARD_REMOVAL_BANNER_TITLE,
  GUARD_REMOVAL_PENDING_BANNER_TITLE,
  GUARD_REMOVED_LINE,
  REMOVE_GUARD_CONNECT_HELPER,
  REMOVE_GUARD_NOT_A_SIGNER_HELPER,
  UNENFORCED_BANNER_LINE,
  UNENFORCED_BANNER_TITLE,
  PARTLY_ENABLED_BANNER_TITLE,
  partlyEnabledBannerLine,
  PARTLY_ENABLED_REMOVE_HELPER,
  REMOVE_CONNECT_HELPER,
  NOT_A_SIGNER_REMOVE_HELPER,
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

/** The apply window closed: the requested root can no longer be applied, only discarded. */
export type ExpiredRequestDrawerState = {
  kind: 'expired-request'
  operation: AllowlistScheduledChange['operation']
  action: 'discard'
  helper: string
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

/** The guard holds only the transaction slot, where it rejects setting the module slot: removal is the way out. */
export type PartlyEnabledAllowlistDrawerState = {
  kind: 'unenforced'
  action: 'remove' | 'connect'
  disabled: boolean
  helper?: string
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
  | ClosedDrawerState
  | ScheduledDrawerState
  | ReadyToApplyDrawerState
  | ExpiredRequestDrawerState
  | RemoveGuardDrawerState
  | UnenforcedAllowlistDrawerState
  | PartlyEnabledAllowlistDrawerState

export type ActiveAllowlistPolicy = AllowlistPolicy & { status: 'active' }

export type AllowlistDrawerPolicy = ActiveAllowlistPolicy | PendingAllowlistPolicy

/** A wallet that is not a signer gets no reason until it is known whether it is a proposer. */
const reasonOnceKnown = (viewer: Viewer, reason: string): string | undefined =>
  viewer.isProposer === undefined ? undefined : reason

const resolveActive = (viewer: Viewer, isChangeInProgress: boolean): ActiveDrawerState => {
  if (isChangeInProgress) {
    return { kind: 'active', action: 'manage', disabled: true, helper: CHANGE_IN_PROGRESS_HELPER }
  }
  if (!viewer.address) {
    return { kind: 'active', action: 'connect', disabled: false, helper: EDIT_CONNECT_HELPER }
  }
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

const resolveModuleSlotMissing = (viewer: Viewer, isChangeInProgress: boolean): PartlyEnabledAllowlistDrawerState => {
  const base = {
    kind: 'unenforced',
    bannerTitle: PARTLY_ENABLED_BANNER_TITLE,
    bannerLine2: partlyEnabledBannerLine('module'),
  } as const

  if (isChangeInProgress) {
    return { ...base, action: 'remove', disabled: true, helper: CHANGE_IN_PROGRESS_HELPER }
  }
  if (!viewer.address) {
    return { ...base, action: 'connect', disabled: false, helper: REMOVE_CONNECT_HELPER }
  }
  if (!viewer.isSigner && !viewer.isProposer) {
    return { ...base, action: 'remove', disabled: true, helper: reasonOnceKnown(viewer, NOT_A_SIGNER_REMOVE_HELPER) }
  }

  return { ...base, action: 'remove', disabled: false, helper: PARTLY_ENABLED_REMOVE_HELPER }
}

/** The guard holds one slot only: the allowlist is not applied, but nothing was removed. */
const resolveUnenforced = (
  missingGuardSlot: AllowlistPolicy['missingGuardSlot'],
  viewer: Viewer,
  isChangeInProgress: boolean,
): UnenforcedAllowlistDrawerState | PartlyEnabledAllowlistDrawerState => {
  if (missingGuardSlot === 'module') {
    return resolveModuleSlotMissing(viewer, isChangeInProgress)
  }

  return missingGuardSlot
    ? {
        kind: 'unenforced',
        action: 'none',
        bannerTitle: PARTLY_ENABLED_BANNER_TITLE,
        bannerLine2: partlyEnabledBannerLine(missingGuardSlot),
      }
    : UNENFORCED_STATE
}

const resolveRemoveGuard = (viewer: Viewer): RemoveGuardDrawerState => {
  const base = {
    kind: 'remove-guard',
    bannerTitle: GUARD_REMOVAL_BANNER_TITLE,
    bannerLine2: GUARD_REMOVAL_BANNER_LINE,
  } as const

  if (!viewer.address) {
    return { ...base, action: 'connect', disabled: false, helper: REMOVE_GUARD_CONNECT_HELPER }
  }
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

  if (!viewer.address) {
    return { ...base, action: 'connect', disabled: false, helper: APPLY_CONNECT_HELPER }
  }
  if (!viewer.isSigner && !viewer.isProposer) {
    return { ...base, action: 'apply', disabled: true, helper: reasonOnceKnown(viewer, APPLY_NOT_A_SIGNER_HELPER) }
  }

  return { ...base, action: 'apply', disabled: false, helper: APPLY_SIGNER_HELPER }
}

const resolveScheduled = (
  change: AllowlistScheduledChange,
  viewer: Viewer,
  nowMs: number,
): ScheduledDrawerState | ReadyToApplyDrawerState | ExpiredRequestDrawerState => {
  const { operation } = change
  const stage = getApplyStage(change, nowMs)
  if (stage === 'expired') {
    return { kind: 'expired-request', operation, action: 'discard', helper: EXPIRED_HELPER[operation] }
  }
  if (stage === 'ready') {
    return resolveReadyToApply(operation, viewer)
  }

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

  if (!viewer.isSigner) {
    return { ...base, action: 'copy-link' }
  }

  if (viewer.hasSigned === undefined) {
    return { ...base, action: 'review' }
  }

  if (viewer.hasSigned) {
    const missing = policy.confirmationsRequired - policy.confirmationsSubmitted

    return { ...base, action: 'copy-link', bannerLine2: signedAndWaitingLine(missing) }
  }

  return { ...base, action: 'review', bannerLine2: signAndExecuteLine(policy.operation) }
}

const executedLine = (policy: PendingAllowlistPolicy, changeDelay: string): string => {
  if (policy.appliesOnExecution) {
    return APPLIED_ON_EXECUTION_LINE
  }
  if (policy.step === 'apply') {
    return APPLY_EXECUTED_LINE[policy.operation]
  }
  if (policy.step === 'remove-guard') {
    return GUARD_REMOVED_LINE
  }

  return outcomeLine('executed', policy.operation, changeDelay)
}

const resolveClosed = (
  policy: PendingAllowlistPolicy,
  outcome: AllowlistTxOutcome,
  changeDelay: string,
): ClosedDrawerState => ({
  kind: 'closed',
  operation: policy.operation,
  action: 'none',
  bannerTitle: OUTCOME_TITLE[outcome],
  bannerLine2:
    outcome === 'executed' ? executedLine(policy, changeDelay) : outcomeLine(outcome, policy.operation, changeDelay),
})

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

  if (policy.awaitingGuardRemoval) {
    return resolveRemoveGuard(viewer)
  }
  if (policy.scheduledChange) {
    return resolveScheduled(policy.scheduledChange, viewer, nowMs)
  }

  return policy.enabled
    ? resolveActive(viewer, isChangeInProgress)
    : resolveUnenforced(policy.missingGuardSlot, viewer, isChangeInProgress)
}
