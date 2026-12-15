import type { QueuedAllowlistPolicy } from '@safe-global/views/features/spaces/components/Policies/types'
import type { Viewer } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/resolveState'
import {
  APPLY_BEFORE_CANCEL_NOTE,
  APPLY_ONLY_CONNECT_HELPER,
  APPLY_ONLY_NOT_A_SIGNER_HELPER,
  APPLY_SIGNER_HELPER,
  CANCEL_EXECUTED_NOTICE,
  CANCEL_OF_EXPIRED_NOTE,
  CANCEL_QUEUED_NOTICE,
  EXPIRED_APPLY_CONNECT_HELPER,
  EXPIRED_APPLY_NOT_A_SIGNER_HELPER,
  EXPIRED_APPLY_QUEUED_HELPER,
} from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import { CANCEL_SAME_NONCE_NOTE } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { isCancelRow, type AllowlistCancelRow } from '../utils/allowlistCancel'
import { delayedChangeOf, isExpiredChange, isFullySigned, type AllowlistRow } from '../utils/allowlistStatus'
import {
  cannotStartTransaction,
  reasonOnceKnown,
  type AllowlistDrawerPolicy,
  type AllowlistDrawerState,
  type AllowlistPendingDrawerState,
  type CancelNotice,
  type ExpiredRequestDrawerState,
  type LowerNonceCheck,
  type ReadyToApplyDrawerState,
  type ScheduledDrawerState,
} from './resolveState'

/** What the Safe's other queued transactions tell the panel of a row. */
export type RelatedTransactions = {
  /** On a change: the row of the cancel that is queued or processing for it. */
  cancel?: AllowlistCancelRow
  /** On a cancel: the row of the change it stops. */
  cancelledChange?: AllowlistRow
  /** On a cancel: whether lower nonces go before the queued apply of the change it stops. */
  isApplyBehindLowerNonce?: LowerNonceCheck
  /** On an expired change: its apply is still in the Safe's queue. */
  hasQueuedApply?: boolean
}

type ChangeDrawerState =
  ScheduledDrawerState | ReadyToApplyDrawerState | ExpiredRequestDrawerState | AllowlistPendingDrawerState

const CHANGE_KINDS: ReadonlySet<AllowlistDrawerState['kind']> = new Set([
  'scheduled',
  'ready-to-apply',
  'expired-request',
  'pending',
])

const showsChange = (state: AllowlistDrawerState): state is ChangeDrawerState => CHANGE_KINDS.has(state.kind)

const isQueuedApply = (policy: AllowlistRow): policy is QueuedAllowlistPolicy =>
  policy.status === 'pending' && policy.step === 'apply'

const sharesNonce = (cancel: AllowlistCancelRow, change: AllowlistRow): boolean =>
  isQueuedApply(change) && change.nonce === cancel.nonce

const applyHelper = (viewer: Viewer): string | undefined => {
  if (!viewer.address) return APPLY_ONLY_CONNECT_HELPER

  return cannotStartTransaction(viewer) ? reasonOnceKnown(viewer, APPLY_ONLY_NOT_A_SIGNER_HELPER) : APPLY_SIGNER_HELPER
}

/** The notice stands in for the panel's own cancel: a change gets no second one. */
const withNotice = (state: ChangeDrawerState, notice: CancelNotice): ChangeDrawerState =>
  state.kind === 'expired-request' ? { ...state, notice } : { ...state, cancel: undefined, notice }

/** A cancelled change can never run, so its own action is switched off until CGW takes its row away. */
const afterExecutedCancel = (state: ChangeDrawerState, notice: CancelNotice): ChangeDrawerState => {
  switch (state.kind) {
    case 'ready-to-apply':
      return { kind: state.kind, operation: state.operation, action: 'apply', disabled: true, notice }
    case 'pending':
      return { ...state, cancel: undefined, bannerLine2: undefined, helper: undefined, disabled: true, notice }
    default:
      return withNotice(state, notice)
  }
}

const withQueuedCancel = (
  state: ChangeDrawerState,
  change: AllowlistRow,
  cancel: AllowlistCancelRow,
  viewer: Viewer,
): ChangeDrawerState => {
  const cancelled = delayedChangeOf(cancel.operation)
  if (cancel.status === 'activating') {
    return afterExecutedCancel(state, { lines: [CANCEL_EXECUTED_NOTICE[cancelled]], linksToCancel: true })
  }

  const notice: CancelNotice = {
    lines: [CANCEL_QUEUED_NOTICE[cancelled], ...(sharesNonce(cancel, change) ? [CANCEL_SAME_NONCE_NOTE] : [])],
    linksToCancel: true,
  }

  return state.kind === 'ready-to-apply'
    ? { ...state, cancel: undefined, helper: applyHelper(viewer), notice }
    : withNotice(state, notice)
}

const withQueuedApply = (state: ExpiredRequestDrawerState, viewer: Viewer): ExpiredRequestDrawerState => {
  if (!viewer.address) return { ...state, action: 'connect', helper: EXPIRED_APPLY_CONNECT_HELPER }
  if (cannotStartTransaction(viewer)) {
    return {
      ...state,
      action: 'reject',
      disabled: true,
      helper: reasonOnceKnown(viewer, EXPIRED_APPLY_NOT_A_SIGNER_HELPER),
    }
  }

  return { ...state, action: 'reject', disabled: false, helper: EXPIRED_APPLY_QUEUED_HELPER }
}

// S15 and S23: the apply has every signature and no lower nonce before it, the cancel is still collecting its own.
const canApplyRunFirst = (
  cancel: AllowlistCancelRow,
  change: AllowlistRow,
  isApplyBehindLowerNonce: LowerNonceCheck | undefined,
): boolean =>
  isQueuedApply(change) && isFullySigned(change) && isApplyBehindLowerNonce === false && !isFullySigned(cancel)

const withCancelledChange = (
  state: AllowlistPendingDrawerState,
  cancel: AllowlistCancelRow,
  viewer: Viewer,
  { cancelledChange: change, isApplyBehindLowerNonce }: RelatedTransactions,
  nowMs: number,
): AllowlistPendingDrawerState => {
  if (!change) return state

  if (isExpiredChange(change, nowMs)) {
    const notice = { lines: [CANCEL_OF_EXPIRED_NOTE[delayedChangeOf(cancel.operation)]] }

    return viewer.address && !cannotStartTransaction(viewer) ? { ...state, notice, reject: true } : { ...state, notice }
  }

  const lines = [
    ...(sharesNonce(cancel, change) ? [CANCEL_SAME_NONCE_NOTE] : []),
    ...(canApplyRunFirst(cancel, change, isApplyBehindLowerNonce) ? [APPLY_BEFORE_CANCEL_NOTE] : []),
  ]

  return lines.length > 0 ? { ...state, notice: { lines } } : state
}

/**
 * The state of a row's panel as the Safe's other queued transactions change it: the cancel of the row's change, the
 * change a cancel stops, or the apply an expired change left in the queue.
 */
export const withRelatedTransactions = (
  state: AllowlistDrawerState,
  policy: AllowlistDrawerPolicy,
  viewer: Viewer,
  related: RelatedTransactions,
  nowMs: number,
): AllowlistDrawerState => {
  if (isCancelRow(policy)) {
    return state.kind === 'pending' ? withCancelledChange(state, policy, viewer, related, nowMs) : state
  }

  const cleaned = state.kind === 'expired-request' && related.hasQueuedApply ? withQueuedApply(state, viewer) : state
  const { cancel } = related
  // A cancel that failed or was replaced stops nothing.
  if (!cancel || cancel.status === 'failed' || !showsChange(cleaned)) return cleaned

  return withQueuedCancel(cleaned, policy, cancel, viewer)
}
