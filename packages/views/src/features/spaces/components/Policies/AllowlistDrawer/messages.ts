import { differenceInDays, formatDistanceStrict } from 'date-fns'
import { IN_UTC, MS_PER_SECOND, formatTimeUntil, formatUtcDate } from '@safe-global/utils/utils/date'
import { capitalize } from '@safe-global/utils/utils/formatters'
import type { AllowlistScheduledChange, GuardSlotName, PendingPolicyOperation } from '../types'
import type { PendingTxOutcome } from '../SpendingLimitDrawer/resolveState'
import { PENDING_OUTCOME_TITLE } from '../SpendingLimitDrawer/messages'

/** `expired`: the signing window closed before the transaction executed. */
export type AllowlistTxOutcome = PendingTxOutcome | 'expired'

export const PENDING_BANNER_TITLE: Record<PendingPolicyOperation, string> = {
  create: 'The allowlist is not active as the transaction is not yet executed.',
  remove: 'This allowlist is still active until the removal is executed.',
  update: 'The current recipients still apply until the change is executed.',
}

/** Without the guard in the transaction slot, only the transactions of modules are blocked. */
export const guardRemovalConsequence = (missingSlot?: GuardSlotName): string =>
  missingSlot === 'transaction'
    ? "modules can't send anything from this Safe account"
    : "this Safe account can't send anything"

export const guardRemovalPendingBannerTitle = (missingSlot?: GuardSlotName): string =>
  `${capitalize(guardRemovalConsequence(missingSlot))} until the guard is removed.`

export const lowerNonceLine = (safeName: string): string =>
  `First execute the transactions with a lower nonce in the queue of ${safeName}.`

export const LOWER_NONCE_HELPER = 'Transactions with a lower nonce must be executed first.'

export const QUEUE_LINK_LABEL = 'Open queue'

export const EDIT_CONNECT_HELPER = 'Connect a signer or proposer wallet to edit.'

export const NOT_A_SIGNER_EDIT_HELPER = 'Only signers and proposers of this Safe account can edit this allowlist.'

// Every change to the allowlist waits out the guard's delay after execution.
const EXECUTED_LINE: Record<PendingPolicyOperation, (changeDelay: string) => string> = {
  create: (changeDelay) => `After ${changeDelay}, a second transaction needs to be executed to activate the allowlist.`,
  update: (changeDelay) => `After ${changeDelay}, a second transaction needs to be executed to apply the new rules.`,
  remove: (changeDelay) => `After ${changeDelay}, a second transaction needs to be executed to remove the allowlist.`,
}

export const APPLIED_ON_EXECUTION_LINE = 'The allowlist is active now. It can take a moment to show here.'

export const APPLY_EXECUTED_LINE: Record<PendingPolicyOperation, string> = {
  create: APPLIED_ON_EXECUTION_LINE,
  update: 'The new rules apply now. It can take a moment to show here.',
  remove: 'The rules are removed. Remove the guard to finish. It can take a moment to show here.',
}

export const GUARD_REMOVED_LINE = 'The guard is removed. It can take a moment to show here.'

export const OUTCOME_TITLE: Record<AllowlistTxOutcome, string> = {
  ...PENDING_OUTCOME_TITLE,
  expired: 'Transaction expired',
}

const EXPIRED_LINE = 'It can no longer be signed. Set up the allowlist again to retry.'

export const outcomeLine = (
  outcome: AllowlistTxOutcome,
  operation: PendingPolicyOperation,
  changeDelay: string,
): string => {
  if (outcome === 'executed') {
    return EXECUTED_LINE[operation](changeDelay)
  }

  return outcome === 'expired' ? EXPIRED_LINE : 'Close this panel to see the current policies.'
}

export const ACTIVATED_BANNER_TITLE = 'Your allowlist is now active'

export const activatedBannerLine = (safeName: string, recipientCount: number, changeDelay: string): string =>
  `${safeName} can only send the allowed tokens to the ${recipientCount} allowed ${recipientCount === 1 ? 'recipient' : 'recipients'}. Further changes will take ${changeDelay} to apply.`

export const UNENFORCED_BANNER_TITLE = 'Safe policy guard removed'

export const UNENFORCED_BANNER_LINE = 'Allowlist not applied as the guard is removed.'

export const PARTLY_ENABLED_BANNER_TITLE = 'Safe policy guard only partly enabled'

export const PARTLY_ENABLED_REMOVE_HELPER = 'To fix this, remove the allowlist and set it up again.'

export const PARTLY_ENABLED_REMOVE_GUARD_HELPER = 'To fix this, remove the guard and set the allowlist up again.'

export const OWNERS_UNCHECKED_CONSEQUENCE = 'the owners can still send any token to any address'

export const partlyEnabledBannerLine = (missingSlot: GuardSlotName): string =>
  missingSlot === 'module'
    ? `Allowlist not fully applied: the Safe policy guard isn't set as the module guard, so transactions sent through modules skip it. ${PARTLY_ENABLED_REMOVE_HELPER}`
    : `Allowlist not fully applied: the Safe policy guard isn't set as the transaction guard, so ${OWNERS_UNCHECKED_CONSEQUENCE}. ${PARTLY_ENABLED_REMOVE_HELPER}`

export const REMOVE_CONNECT_HELPER = 'Connect a signer or proposer wallet to remove this allowlist.'

export const NOT_A_SIGNER_REMOVE_HELPER = 'Only signers and proposers of this Safe account can remove this allowlist.'

export const NOT_COVERED_BADGE = 'Not covered'

export const NOT_COVERED_LINE =
  'Spenders can still send to any address. When you set the allowlist up again, add the tokens and recipients they use.'

/** A delayed request after `requestConfiguration` executed: waiting out the delay, in its apply window, or past it. */
export type ApplyStage = 'waiting' | 'ready' | 'expired'

type ApplyOperation = AllowlistScheduledChange['operation']

export const APPLY_SECTION_TITLE: Record<ApplyStage, string> = {
  waiting: 'Waiting period',
  ready: 'Apply window',
  expired: 'Request',
}

export const APPLY_READY_LABEL: Record<ApplyStage, string> = {
  waiting: 'Can be applied from',
  ready: 'Ready since',
  expired: 'Ready since',
}

export const APPLY_END_LABEL: Record<ApplyStage, string> = {
  waiting: 'Apply by',
  ready: 'Apply by',
  expired: 'Expired',
}

export const REQUESTED_LABEL = 'Requested'

export const SAFE_ACCOUNT_LABEL = 'Safe account'

// A first allowlist reads as one thing ("it"); an edit reads as the changes ("they"), as in the design.
const WAITING_TITLE: Record<ApplyOperation, (timeLeft: string) => string> = {
  create: (timeLeft) => `Your allowlist can be applied in ${timeLeft}`,
  update: (timeLeft) => `Your changes can be applied in ${timeLeft}`,
  remove: (timeLeft) => `Your allowlist can be removed in ${timeLeft}`,
}

const READY_TITLE: Record<ApplyOperation, string> = {
  create: 'Your allowlist is ready to apply',
  update: 'Your changes are ready to apply',
  remove: 'Your allowlist is ready to remove',
}

const EXPIRED_TITLE: Record<ApplyOperation, string> = {
  create: 'Your allowlist expired',
  update: 'Your changes expired',
  remove: 'Your removal expired',
}

export const applyBannerTitle = (stage: ApplyStage, operation: ApplyOperation, timeLeft: string): string => {
  switch (stage) {
    case 'waiting':
      return WAITING_TITLE[operation](timeLeft)
    case 'ready':
      return READY_TITLE[operation]
    case 'expired':
      return EXPIRED_TITLE[operation]
  }
}

export type ApplyBannerDetails = {
  readyAt: string
  /** Unset when CGW does not know when the apply window closes. */
  endAt?: string
  /** Unset until the Safe's setup has loaded. */
  signatures?: { threshold: number; owners: number }
}

const WAITING_LINE: Record<ApplyOperation, (readyAt: string) => string> = {
  create: (readyAt) =>
    `From ${readyAt}, a second transaction will need to be executed to apply it. Until then, transactions aren't checked against it.`,
  update: (readyAt) =>
    `From ${readyAt}, a second transaction will need to be executed to apply them. Until then, the current rules apply.`,
  remove: (readyAt) =>
    `From ${readyAt}, a second transaction will need to be executed to remove it. Until then, the allowlist stays active.`,
}

const READY_LINE_START: Record<ApplyOperation, string> = {
  create: 'It takes effect once a second transaction is executed.',
  update: 'They take effect once a second transaction is executed.',
  remove: 'Its rules are deleted once a second transaction is executed, and the guard can then be removed.',
}

const EXPIRED_LINE_BY: Record<ApplyOperation, (by: string) => string> = {
  create: (by) =>
    `It wasn't applied ${by}, so it can't take effect anymore. Transactions aren't checked against an allowlist.`,
  update: (by) => `They weren't applied ${by}, so they can't take effect anymore. The current rules stay in place.`,
  remove: (by) => `It wasn't applied ${by}, so the allowlist stays active.`,
}

export const applyBannerLine = (
  stage: ApplyStage,
  operation: ApplyOperation,
  { readyAt, endAt, signatures }: ApplyBannerDetails,
): string => {
  switch (stage) {
    case 'waiting':
      return WAITING_LINE[operation](readyAt)
    case 'ready': {
      const needs = signatures
        ? `It needs ${signatures.threshold} of ${signatures.owners} signatures`
        : "It needs the Safe account's signatures"
      const deadline = endAt ? ` and must be executed by ${endAt}` : ''

      return `${READY_LINE_START[operation]} ${needs}${deadline}.`
    }
    case 'expired':
      return EXPIRED_LINE_BY[operation](endAt ? `by ${endAt}` : 'in time')
  }
}

export const APPLY_SIGNER_HELPER = 'Any signer or proposer can start this transaction.'

export const APPLY_NOT_A_SIGNER_HELPER = 'Only signers and proposers of this Safe account can apply this allowlist.'

/** While a cancel is queued for the change, so the panel offers no second one. */
export const APPLY_ONLY_CONNECT_HELPER = 'Connect a signer or proposer wallet to apply this change.'

export const APPLY_ONLY_NOT_A_SIGNER_HELPER = 'Only signers and proposers of this Safe account can apply this change.'

export const APPLY_CONNECT_HELPER: Record<ApplyOperation, string> = {
  create: 'Connect a signer or proposer wallet to apply the allowlist.',
  update: 'Connect a signer or proposer wallet to apply or cancel the edit.',
  remove: 'Connect a signer or proposer wallet to apply or cancel the removal.',
}

/** One line above both buttons of a change that is ready to apply: its apply and its cancel. */
export const APPLY_OR_CANCEL_SIGNER_HELPER = 'Any signer or proposer can apply or cancel this change.'

export const APPLY_OR_CANCEL_NOT_A_SIGNER_HELPER =
  'Only signers and proposers of this Safe account can apply or cancel this change.'

/** Offered on an expired request once nothing of it is left in the queue, so its row does not stay for good. */
export const DISCARD_LABEL = 'Discard'

/** Discard stays disabled while a cancel of the expired change is queued. */
export const DISCARD_AFTER_CANCEL_HELPER =
  'A cancel of this change is still in the queue. Clean it up before you discard the change.'

export const DISCARD_ERROR = "Couldn't discard the request. Try again."

export const EXPIRED_REQUEST_HELPER: Record<ApplyOperation, string> = {
  create: 'To use an allowlist, set it up again.',
  update: 'To change the rules, edit the allowlist again.',
  remove: 'To remove the allowlist, request the removal again.',
}

/** Opens the reject flow of the single Safe: replace the transaction, reject it on chain or delete it from the queue. */
export const REJECT_TRANSACTION_LABEL = 'Reject transaction'

/** The apply of an expired change is still in the Safe's queue. */
export const EXPIRED_APPLY_QUEUED_HELPER =
  'The apply transaction is still in the queue and can no longer be executed. Reject it to clean up the queue.'

export const EXPIRED_APPLY_CONNECT_HELPER =
  'The apply transaction is still in the queue. Connect a signer or proposer wallet to reject it.'

export const EXPIRED_APPLY_NOT_A_SIGNER_HELPER =
  'The apply transaction is still in the queue. Only signers and proposers of this Safe account can reject it.'

export const GUARD_REMOVAL_BANNER_TITLE = 'Your allowlist is removed'

export const guardRemovalBannerLine = (missingSlot?: GuardSlotName): string =>
  `Remove the guard to finish. Until then, ${guardRemovalConsequence(missingSlot)}.`

export const REMOVE_GUARD_LABEL = 'Remove guard'

export const REMOVE_GUARD_CONNECT_HELPER = 'Connect a signer or proposer wallet to remove the guard.'

export const REMOVE_GUARD_NOT_A_SIGNER_HELPER = 'Only signers and proposers of this Safe account can remove the guard.'

/** Under a disabled Remove guard: the Safe's guards are not read yet, or the removal would take another guard off too. */
export const GUARD_REMOVAL_CHECK_NOTE = {
  loading: 'Checking the guards on this Safe account…',
  failed: "Couldn't check the guards on this Safe account. Reload to try again.",
  'other-module-guard':
    "This Safe account has another module guard, which this would remove too. Remove the transaction guard in the Safe's settings instead.",
  'other-transaction-guard':
    "This Safe account has another transaction guard, which this would remove too. Remove the module guard in the Safe's settings instead.",
  'other-guards': GUARD_REMOVED_LINE,
} as const

export const MANAGE_LOCKED_HELPER = 'Upgrade to Business to edit or remove the recipient allowlist.'

export const APPLY_LOCKED_HELPER = 'Upgrade to Business to apply this allowlist.'

export const APPLY_OR_CANCEL_LOCKED_HELPER = 'Upgrade to Business to apply or cancel this change.'

export const REMOVE_GUARD_LOCKED_HELPER = 'Upgrade to Business to remove the guard.'

export const DISCARD_LOCKED_HELPER = 'Upgrade to Business to discard this request.'

/** A requested change that a cancel (`invalidateRoot`) can stop; a requested setup offers none. */
export type CancellableChange = 'edit' | 'removal'

export const CANCEL_LABEL: Record<CancellableChange, string> = {
  edit: 'Cancel edit',
  removal: 'Cancel removal',
}

export const CANCEL_CONNECT_HELPER: Record<CancellableChange, string> = {
  edit: 'Connect a signer or proposer wallet to cancel the edit.',
  removal: 'Connect a signer or proposer wallet to cancel the removal.',
}

export const CANCEL_NOT_A_SIGNER_HELPER: Record<CancellableChange, string> = {
  edit: 'Only signers and proposers of this Safe account can cancel the edit.',
  removal: 'Only signers and proposers of this Safe account can cancel the removal.',
}

export const CANCEL_LOCKED_HELPER: Record<CancellableChange, string> = {
  edit: 'Upgrade to Business to cancel the edit.',
  removal: 'Upgrade to Business to cancel the removal.',
}

/** On the panel of a queued cancel: what is in force, and the change the cancel stops. */
export const CANCEL_BANNER_TITLE: Record<CancellableChange, string> = {
  edit: 'The current rules still apply. The edit is cancelled once this transaction is executed.',
  removal: 'The current rules still apply. The removal is cancelled once this transaction is executed.',
}

export const CANCEL_SIGN_AND_EXECUTE_LINE: Record<CancellableChange, string> = {
  edit: 'Sign and execute the transaction to cancel the edit.',
  removal: 'Sign and execute the transaction to cancel the removal.',
}

export const CANCEL_EXECUTE_LINE: Record<CancellableChange, string> = {
  edit: 'Execute the transaction to cancel the edit.',
  removal: 'Execute the transaction to cancel the removal.',
}

export const CANCEL_EXECUTED_LINE: Record<CancellableChange, string> = {
  edit: 'The edit is cancelled. It can take a moment to show here.',
  removal: 'The removal is cancelled. It can take a moment to show here.',
}

/** On the panel of a change, in place of a second cancel. */
export const CANCEL_QUEUED_NOTICE: Record<CancellableChange, string> = {
  edit: 'A cancel of this edit is queued.',
  removal: 'A cancel of this removal is queued.',
}

export const CANCEL_LINK_LABEL = 'View cancel'

/** On the panel of a change whose cancel is executed, until CGW serves it. */
export const CANCEL_EXECUTED_NOTICE: Record<CancellableChange, string> = {
  edit: 'The cancel of this edit is executed, so it can no longer be applied. It can take a moment to show here.',
  removal: 'The cancel of this removal is executed, so it can no longer be applied. It can take a moment to show here.',
}

/** On the panel of a cancel while the apply it competes with is ready to execute. */
export const APPLY_BEFORE_CANCEL_NOTE = 'The apply can still be executed before this cancel has all its signatures.'

/** On the panel of a cancel whose change has expired. */
export const CANCEL_OF_EXPIRED_NOTE: Record<CancellableChange, string> = {
  edit: 'The edit expired and can no longer be applied. Signers can clean up this cancel: delete it, reject it on chain or replace it.',
  removal:
    'The removal expired and can no longer be applied. Signers can clean up this cancel: delete it, reject it on chain or replace it.',
}

const isLastDay = (until: number, nowMs: number): boolean => differenceInDays(until * MS_PER_SECOND, nowMs, IN_UTC) < 1

const daysLeft = (until: number, nowMs: number): string =>
  formatDistanceStrict(until * MS_PER_SECOND, nowMs, { ...IN_UTC, unit: 'day', roundingMethod: 'floor' })

/** `6 days left · until Oct 21, 2026`. Takes unix SECONDS; an expiry in the past is a closed state, not shown. */
export const timeToSignLine = (expiresAt: number, nowMs: number): string =>
  `${isLastDay(expiresAt, nowMs) ? 'Less than a day left' : `${daysLeft(expiresAt, nowMs)} left`} · until ${formatUtcDate(expiresAt)}`

/** `Apply in 23 hours 59 minutes`, for the button that stays disabled until the guard's delay is over. Takes unix SECONDS. */
export const applyInLabel = (appliesAt: number, nowMs: number): string =>
  `Apply in ${formatTimeUntil(appliesAt, nowMs)}`

/** `23 hours 59 minutes left` within the last day, else `6 days left`. Takes unix SECONDS. */
export const timeLeftLabel = (until: number, nowMs: number): string =>
  `${isLastDay(until, nowMs) ? formatTimeUntil(until, nowMs) : daysLeft(until, nowMs)} left`

/** Under a disabled action, while the Safe's queue has not said whether the action is safe. */
export const QUEUE_CHECK_NOTE: Record<'loading' | 'failed', string> = {
  loading: "Checking the Safe's queue…",
  failed: "Couldn't check the Safe's queue. Reload to try again.",
}

/** Why the rules in force can't be edited or removed now, or a first allowlist can't be set up. */
export const CHANGE_BLOCK_TEXT: Record<'queued' | 'guard-queued' | 'requested' | 'loading' | 'failed', string> = {
  queued: 'Execute, reject or delete the queued transaction of this allowlist first.',
  'guard-queued': "A queued transaction changes this Safe's guard. Reject or delete it first.",
  requested: "A change to this allowlist is in progress. Wait until it's done to make another.",
  loading: QUEUE_CHECK_NOTE.loading,
  failed: "Couldn't check the Safe's queue.",
}

export const VIEW_TRANSACTION_LABEL = 'View transaction'
export const RETRY_LABEL = 'Retry'

/** Above the islands of the panel, one per token with its recipients. */
export const TOKENS_AND_RECIPIENTS_TITLE = 'Tokens and recipients'
