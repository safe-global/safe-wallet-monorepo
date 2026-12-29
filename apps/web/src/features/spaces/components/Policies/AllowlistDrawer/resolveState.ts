import type {
  AllowlistPolicy,
  AllowlistScheduledChange,
  GuardSlotName,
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
  CHANGE_BLOCK_TEXT,
  EDIT_CONNECT_HELPER,
  EXPIRED_REQUEST_HELPER,
  LOWER_NONCE_HELPER,
  NOT_A_SIGNER_EDIT_HELPER,
  OUTCOME_TITLE,
  PENDING_BANNER_TITLE,
  APPLY_CONNECT_HELPER,
  APPLY_NOT_A_SIGNER_HELPER,
  APPLY_OR_CANCEL_NOT_A_SIGNER_HELPER,
  APPLY_OR_CANCEL_SIGNER_HELPER,
  APPLY_EXECUTED_LINE,
  APPLY_SIGNER_HELPER,
  guardRemovalBannerLine,
  GUARD_REMOVAL_BANNER_TITLE,
  GUARD_REMOVAL_CHECK_NOTE,
  guardRemovalPendingBannerTitle,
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
  CANCEL_BANNER_TITLE,
  CANCEL_CONNECT_HELPER,
  CANCEL_EXECUTE_LINE,
  CANCEL_EXECUTED_LINE,
  CANCEL_NOT_A_SIGNER_HELPER,
  CANCEL_SIGN_AND_EXECUTE_LINE,
  lowerNonceLine,
  outcomeLine,
  type AllowlistTxOutcome,
  type CancellableChange,
} from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import { POLICY_CHANGE_DELAY } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import {
  cancellableChangeOf,
  delayedChangeOf,
  getAllowlistOutcome,
  getApplyStage,
  isFullySigned,
} from '../utils/allowlistStatus'

/** The cancel of a requested change (`invalidateRoot`), offered under the panel's own action. */
export type CancelAction = {
  change: CancellableChange
  action: 'cancel' | 'connect'
  disabled: boolean
  helper?: string
  isBlocked?: true
}

/** What the panels of a change and of its cancel say about each other, under their banner. */
export type CancelNotice = {
  lines: string[]
  /** On the panel of the change: the notice links to the row of its cancel. */
  linksToCancel?: true
}

/** The request executed and waits out the guard's delay: the apply button stays disabled until then. */
export type ScheduledDrawerState = {
  kind: 'scheduled'
  operation: AllowlistScheduledChange['operation']
  action: 'apply-later'
  disabled: true
  /** Unset for a setup, and once a cancel is queued. */
  cancel?: CancelAction
  notice?: CancelNotice
}

/** The delay is over: `applyConfiguration` can be proposed until the apply window closes. */
export type ReadyToApplyDrawerState = {
  kind: 'ready-to-apply'
  operation: AllowlistScheduledChange['operation']
  action: 'apply' | 'connect'
  disabled: boolean
  helper?: string
  /** Unset for a setup, while the panel's own action connects a wallet, and once a cancel is queued. */
  cancel?: CancelAction
  notice?: CancelNotice
  isBlocked?: true
}

/** The apply window closed: the requested root can no longer be applied. */
export type ExpiredRequestDrawerState = {
  kind: 'expired-request'
  operation: AllowlistScheduledChange['operation']
  /** `discard` drops the expired request; `reject` cleans up the apply an expired edit or removal left queued. */
  action: 'none' | 'discard' | 'reject' | 'connect'
  disabled?: boolean
  helper?: string
  notice?: CancelNotice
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

/** The guard is in no slot. No flow can put it back, so there is nothing to offer. */
export type UnenforcedAllowlistDrawerState = {
  kind: 'unenforced'
  action: 'none'
  bannerTitle: string
  bannerLine2: string
}

/** The guard holds one slot, and the way out is to remove the allowlist, which deletes its rules before the guard. */
export type PartlyEnabledAllowlistDrawerState = {
  kind: 'unenforced'
  action: 'remove' | 'connect'
  disabled: boolean
  helper?: string
  bannerTitle: string
  bannerLine2: string
  isBlocked?: true
}

/** The Safe's queue has not answered yet, or could not be read. */
export type QueueUnknown = 'loading' | 'failed'

/** What the Safe's guard slots, read on chain, say about the guard removal: `ok`, or why it is held back. */
export type GuardRemovalCheck = 'ok' | keyof typeof GUARD_REMOVAL_CHECK_NOTE

/** Whether a lower-nonce transaction must execute first; unknown while the Safe's nonce is. */
export type LowerNonceCheck = boolean | QueueUnknown

/** Every signature is in, but a lower-nonce transaction in the Safe's queue has to execute first, or may have to. */
export type AllowlistPendingDrawerState = PendingDrawerState & {
  waitsForLowerNonce?: true
  nonceUnknown?: QueueUnknown
  /** Set on a queued apply: the change it applies can still be cancelled. Unset once a cancel is queued. */
  cancel?: CancelAction
  notice?: CancelNotice
  /** The cancel of the change is executed, so the transaction of the row can no longer run. */
  disabled?: true
  /** Set on a cancel whose change has expired: the reject flow cleans it up, under the panel's own action. */
  reject?: true
}

type QueuedChangeBlock = {
  /** `guard-queued`: the transaction sets, replaces or removes a guard of the Safe. */
  reason: 'queued' | 'guard-queued'
  safeTxHash: string
}

type RequestedChangeBlock = { reason: 'requested' }

/** Why the allowlist can't be changed now, or a first one can't be set up. */
export type AllowlistChangeBlock =
  QueuedChangeBlock | RequestedChangeBlock | { reason: QueueUnknown; retry?: () => void }

export const isQueuedBlock = (block: AllowlistChangeBlock | undefined): block is QueuedChangeBlock =>
  block?.reason === 'queued' || block?.reason === 'guard-queued'

export type AllowlistActiveDrawerState = ActiveDrawerState & { isBlocked?: true }

export type AllowlistDrawerState =
  | AllowlistActiveDrawerState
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
export const reasonOnceKnown = (viewer: Viewer, reason: string): string | undefined =>
  viewer.isProposer === undefined ? undefined : reason

export const cannotStartTransaction = (viewer: Viewer): boolean => !viewer.isSigner && !viewer.isProposer

const blockedBy = ({ reason }: AllowlistChangeBlock) =>
  ({ disabled: true, isBlocked: true, helper: CHANGE_BLOCK_TEXT[reason] }) as const

/** Whether the block is certain, so that it comes before what the viewer could do about the allowlist. */
const isKnownBlock = (block: AllowlistChangeBlock | undefined): block is QueuedChangeBlock | RequestedChangeBlock =>
  isQueuedBlock(block) || block?.reason === 'requested'

const resolveActive = (viewer: Viewer, changeBlock?: AllowlistChangeBlock): AllowlistActiveDrawerState => {
  const base = { kind: 'active', action: 'manage' } as const

  if (isKnownBlock(changeBlock)) {
    return { ...base, ...blockedBy(changeBlock) }
  }
  if (!viewer.address) {
    return { kind: 'active', action: 'connect', disabled: false, helper: EDIT_CONNECT_HELPER }
  }
  if (cannotStartTransaction(viewer)) {
    return { ...base, disabled: true, helper: reasonOnceKnown(viewer, NOT_A_SIGNER_EDIT_HELPER) }
  }

  return changeBlock ? { ...base, ...blockedBy(changeBlock) } : { ...base, disabled: false }
}

const UNENFORCED_STATE: UnenforcedAllowlistDrawerState = {
  kind: 'unenforced',
  action: 'none',
  bannerTitle: UNENFORCED_BANNER_TITLE,
  bannerLine2: UNENFORCED_BANNER_LINE,
}

const resolvePartlyEnabled = (
  missingSlot: GuardSlotName,
  viewer: Viewer,
  changeBlock?: AllowlistChangeBlock,
): PartlyEnabledAllowlistDrawerState => {
  const base = {
    kind: 'unenforced',
    bannerTitle: PARTLY_ENABLED_BANNER_TITLE,
    bannerLine2: partlyEnabledBannerLine(missingSlot),
  } as const

  if (isKnownBlock(changeBlock)) {
    return { ...base, action: 'remove', ...blockedBy(changeBlock) }
  }
  if (!viewer.address) {
    return { ...base, action: 'connect', disabled: false, helper: REMOVE_CONNECT_HELPER }
  }
  if (cannotStartTransaction(viewer)) {
    return { ...base, action: 'remove', disabled: true, helper: reasonOnceKnown(viewer, NOT_A_SIGNER_REMOVE_HELPER) }
  }

  return changeBlock
    ? { ...base, action: 'remove', ...blockedBy(changeBlock) }
    : { ...base, action: 'remove', disabled: false, helper: PARTLY_ENABLED_REMOVE_HELPER }
}

const resolveUnenforced = (
  missingGuardSlot: AllowlistPolicy['missingGuardSlot'],
  viewer: Viewer,
  changeBlock?: AllowlistChangeBlock,
): UnenforcedAllowlistDrawerState | PartlyEnabledAllowlistDrawerState =>
  missingGuardSlot ? resolvePartlyEnabled(missingGuardSlot, viewer, changeBlock) : UNENFORCED_STATE

const resolveRemoveGuard = (
  viewer: Viewer,
  missingGuardSlot: AllowlistPolicy['missingGuardSlot'],
): RemoveGuardDrawerState => {
  const base = {
    kind: 'remove-guard',
    bannerTitle: GUARD_REMOVAL_BANNER_TITLE,
    bannerLine2: guardRemovalBannerLine(missingGuardSlot),
  } as const

  if (!viewer.address) {
    return { ...base, action: 'connect', disabled: false, helper: REMOVE_GUARD_CONNECT_HELPER }
  }
  if (cannotStartTransaction(viewer)) {
    return {
      ...base,
      action: 'remove-guard',
      disabled: true,
      helper: reasonOnceKnown(viewer, REMOVE_GUARD_NOT_A_SIGNER_HELPER),
    }
  }

  return { ...base, action: 'remove-guard', disabled: false, helper: APPLY_SIGNER_HELPER }
}

/** CGW lists only the slots that hold the policy guard, so only the chain shows another guard that the removal would clear. */
export const withGuardRemovalCheck = (
  state: AllowlistDrawerState,
  check: GuardRemovalCheck = 'ok',
): AllowlistDrawerState =>
  state.kind === 'remove-guard' && state.action === 'remove-guard' && !state.disabled && check !== 'ok'
    ? { ...state, disabled: true, helper: GUARD_REMOVAL_CHECK_NOTE[check] }
    : state

const resolveCancel = (operation: AllowlistScheduledChange['operation'], viewer: Viewer): CancelAction | undefined => {
  const change = cancellableChangeOf(operation)
  if (!change) {
    return undefined
  }

  if (!viewer.address) {
    return { change, action: 'connect', disabled: false, helper: CANCEL_CONNECT_HELPER[change] }
  }
  if (cannotStartTransaction(viewer)) {
    return {
      change,
      action: 'cancel',
      disabled: true,
      helper: reasonOnceKnown(viewer, CANCEL_NOT_A_SIGNER_HELPER[change]),
    }
  }

  return { change, action: 'cancel', disabled: false }
}

const resolveReadyToApply = (
  operation: AllowlistScheduledChange['operation'],
  viewer: Viewer,
): ReadyToApplyDrawerState => {
  const base = { kind: 'ready-to-apply', operation } as const

  if (!viewer.address) {
    return { ...base, action: 'connect', disabled: false, helper: APPLY_CONNECT_HELPER[operation] }
  }

  const disabled = cannotStartTransaction(viewer)
  const change = cancellableChangeOf(operation)

  if (!change) {
    return {
      ...base,
      action: 'apply',
      disabled,
      helper: disabled ? reasonOnceKnown(viewer, APPLY_NOT_A_SIGNER_HELPER) : APPLY_SIGNER_HELPER,
    }
  }

  return {
    ...base,
    action: 'apply',
    disabled,
    helper: disabled ? reasonOnceKnown(viewer, APPLY_OR_CANCEL_NOT_A_SIGNER_HELPER) : APPLY_OR_CANCEL_SIGNER_HELPER,
    cancel: { change, action: 'cancel', disabled },
  }
}

const resolveExpired = (operation: AllowlistScheduledChange['operation']): ExpiredRequestDrawerState => ({
  kind: 'expired-request',
  operation,
  action: 'discard',
  helper: EXPIRED_REQUEST_HELPER[operation],
})

const resolveScheduled = (
  change: AllowlistScheduledChange,
  viewer: Viewer,
  nowMs: number,
): ScheduledDrawerState | ReadyToApplyDrawerState | ExpiredRequestDrawerState => {
  const { operation } = change
  const stage = getApplyStage(change, nowMs)
  if (stage === 'expired') {
    return resolveExpired(operation)
  }
  if (stage === 'ready') {
    return resolveReadyToApply(operation, viewer)
  }

  const cancel = resolveCancel(operation, viewer)

  return { kind: 'scheduled', operation, action: 'apply-later', disabled: true, ...(cancel && { cancel }) }
}

const pendingBannerTitle = (policy: PendingAllowlistPolicy): string => {
  if (policy.step === 'cancel') {
    return CANCEL_BANNER_TITLE[delayedChangeOf(policy.operation)]
  }

  return policy.step === 'remove-guard'
    ? guardRemovalPendingBannerTitle(policy.missingGuardSlot)
    : PENDING_BANNER_TITLE[policy.operation]
}

const pendingExecuteLine = (policy: PendingAllowlistPolicy): string =>
  policy.step === 'cancel' ? CANCEL_EXECUTE_LINE[delayedChangeOf(policy.operation)] : executeLine(policy.operation)

const pendingSignLine = (policy: PendingAllowlistPolicy): string =>
  policy.step === 'cancel'
    ? CANCEL_SIGN_AND_EXECUTE_LINE[delayedChangeOf(policy.operation)]
    : signAndExecuteLine(policy.operation)

const resolvePending = (
  policy: PendingAllowlistPolicy,
  viewer: Viewer,
  safeName: string,
  isBehindLowerNonce: LowerNonceCheck | undefined,
): AllowlistPendingDrawerState => {
  const hasAllSignatures = isFullySigned(policy)
  const waitsForLowerNonce = hasAllSignatures && isBehindLowerNonce === true
  const nonceUnknown =
    hasAllSignatures && typeof isBehindLowerNonce !== 'boolean' ? (isBehindLowerNonce ?? 'loading') : undefined
  const base = {
    kind: 'pending',
    operation: policy.operation,
    bannerTitle: pendingBannerTitle(policy),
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
  if (hasAllSignatures) {
    if (waitsForLowerNonce) {
      return { ...base, action: 'review', bannerLine2: lowerNonceLine(safeName), helper: LOWER_NONCE_HELPER }
    }

    return nonceUnknown
      ? { ...base, action: 'review' }
      : { ...base, action: 'review', bannerLine2: pendingExecuteLine(policy) }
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

  return { ...base, action: 'review', bannerLine2: pendingSignLine(policy) }
}

const executedLine = (policy: PendingAllowlistPolicy, changeDelay: string): string => {
  if (policy.appliesOnExecution) {
    return APPLIED_ON_EXECUTION_LINE
  }
  if (policy.step === 'cancel') {
    return CANCEL_EXECUTED_LINE[delayedChangeOf(policy.operation)]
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
  changeBlock?: AllowlistChangeBlock,
): AllowlistDrawerState => {
  if (policy.status !== 'active') {
    if (outcome) {
      return resolveClosed(policy, outcome, changeDelay)
    }

    const pending = resolvePending(policy, viewer, safeName, isBehindLowerNonce)
    // Without a wallet the panel's own action connects one.
    const cancel = policy.step === 'apply' && viewer.address ? resolveCancel(policy.operation, viewer) : undefined

    return cancel ? { ...pending, cancel } : pending
  }

  if (policy.awaitingGuardRemoval) {
    return resolveRemoveGuard(viewer, policy.missingGuardSlot)
  }
  if (policy.scheduledChange) {
    return resolveScheduled(policy.scheduledChange, viewer, nowMs)
  }

  return policy.enabled
    ? resolveActive(viewer, changeBlock)
    : resolveUnenforced(policy.missingGuardSlot, viewer, changeBlock)
}

const blockCancel = (cancel: CancelAction, helper: string): CancelAction =>
  cancel.action === 'cancel' && !cancel.disabled ? { ...cancel, disabled: true, helper, isBlocked: true } : cancel

const blockApply = (state: ReadyToApplyDrawerState, helper: string): ReadyToApplyDrawerState =>
  state.action === 'apply' && !state.disabled
    ? { ...state, disabled: true, helper, isBlocked: true, cancel: state.cancel && { ...state.cancel, disabled: true } }
    : state

/** Disables the apply and the cancel of a requested change; a viewer who can start neither keeps their own reason. */
export const withChangeBlock = (state: AllowlistDrawerState, block?: AllowlistChangeBlock): AllowlistDrawerState => {
  if (!block) {
    return state
  }
  const helper = CHANGE_BLOCK_TEXT[block.reason]

  if (state.kind === 'ready-to-apply') {
    return blockApply(state, helper)
  }

  return (state.kind === 'scheduled' || state.kind === 'pending') && state.cancel
    ? { ...state, cancel: blockCancel(state.cancel, helper) }
    : state
}
