import {
  MIN_POLICY_GUARD_SAFE_VERSION,
  POLICY_GUARD_DELAY_SECONDS,
} from '@safe-global/utils/features/policy-guard/constants'
import { formatDurationFromMilliseconds } from '@safe-global/utils/utils/formatters'
import type { GuardSlotName } from '@safe-global/views/features/spaces/components/Policies/types'
import { guardRemovalConsequence } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'

/** How long a policy change waits before it applies, e.g. `3 minutes`. */
export const formatPolicyChangeDelay = (delaySeconds: number): string =>
  formatDurationFromMilliseconds(delaySeconds * 1_000, ['days', 'hours', 'minutes', 'seconds']) || '0 seconds'

/** The same delay as an adjective, e.g. `3-minute`, for "a 3-minute wait". */
export const formatPolicyChangeDelayAdjective = (delaySeconds: number): string =>
  formatPolicyChangeDelay(delaySeconds).replace(/(\d+) (day|hour|minute|second)s?/g, '$1-$2')

/** The delay of the guard the setup installs */
export const POLICY_CHANGE_DELAY = formatPolicyChangeDelay(POLICY_GUARD_DELAY_SECONDS)

export const FLOW_SUBTITLE = 'Allowlist'

export const NESTED_SAFES_NOT_SUPPORTED_TEXT =
  "Nested Safe accounts don't support policies, so they aren't listed here."
export const NESTED_SAFES_LINK_TEXT = 'What are Nested Safes?'

export const OPEN_APPROVALS_TITLE = 'Your Safe may have open approvals'
export const OPEN_APPROVALS_DESCRIPTION = 'Make sure to revoke them all before proceeding'
export const OPEN_APPROVALS_DETAILS_LABEL = 'About open approvals'
export const OPEN_APPROVALS_DETAILS =
  'The allowlist only works as expected for a token when all approvals for that token on this chain are revoked.'
export const REVOKE_APPROVALS_LABEL = 'Revoke approvals'

export const RECOVERY_BLOCKED_TITLE = 'The allowlist blocks account recovery'
export const RECOVERY_BLOCKED_DESCRIPTION =
  "While the allowlist is active, Recoverers can't restore access to this Safe account."
export const RECOVERY_BLOCKED_ACKNOWLEDGEMENT =
  "I understand that account recovery will not work while the allowlist is active. If too many signers lose access, this Safe account can't be recovered."
export const RECOVERY_LOADING_TEXT = 'Checking account recovery…'
export const RECOVERY_LOAD_ERROR_TEXT = 'Could not check account recovery. You can continue once it loads.'

export const NO_ELIGIBLE_SAFES_TITLE = 'No eligible Safes'
export const NO_ELIGIBLE_SAFES_DESCRIPTION = `Recipient allowlists need a Safe account on a supported network, running Safe v${MIN_POLICY_GUARD_SAFE_VERSION} or newer.`

export const RECIPIENT_DUPLICATE_ERROR = 'Already in the list'
export const RECIPIENT_IS_SAFE_ERROR = 'Cannot add the Safe account itself as recipient'
export const RECIPIENT_RESERVED_ERROR = 'This recipient address is not valid'

export const SUMMARY_DETAILS_LABEL = 'When this takes effect'

export const TOKEN_FIELD_LABEL = 'Token'
export const RECIPIENTS_FIELD_LABEL = 'Recipients'
export const RECIPIENTS_FIELD_DESCRIPTION = 'Only transfers of this token to these recipients will be allowed.'
export const ADD_TOKEN_LABEL = 'Add token'
export const REMOVE_TOKEN_LABEL = 'Remove token'
export const TOKEN_ALREADY_ADDED_TEXT = 'This token is already in the allowlist. Add the recipients to its card.'
export const TOKENS_SEARCH_PLACEHOLDER = 'Search tokens by name or address'
export const TOKENS_LOAD_ERROR_TEXT = 'Could not load the tokens in this account.'
export const SPENDING_LIMITS_LOAD_ERROR_TEXT =
  'Could not load the spending limits of this account. You can continue once they load.'
export const SPENDING_LIMIT_TOKENS_GROUP_LABEL = 'In spending limits'
export const OTHER_TOKENS_GROUP_LABEL = 'Other tokens'
export const SPENDING_LIMIT_TOKEN_HINT =
  "This Safe account has a spending limit for this token. Add the token, so the allowlist doesn't block the spending limit."
export const SELECT_ALL_LABEL = 'Select all'

export const UNKNOWN_TOKEN_DETAIL = 'Unknown token'
export const NOT_ERC20_TOKEN_TEXT = 'Only ERC-20 tokens can be added.'

export const RECIPIENTS_SEARCH_PLACEHOLDER = 'Search contacts or paste an address'
export const RECIPIENTS_NOT_FOUND_TEXT = 'No contacts found. Paste an address or ENS name to add it.'
export const IN_ADDRESS_BOOK_LABEL = 'In your address book'
export const RECIPIENT_FALLBACK_NAME = 'New recipient'

export const SPACE_CONTACTS_LABEL = 'Contacts of'
export const LOCAL_CONTACTS_LABEL = 'Local contacts'
export const LOCAL_CONTACTS_TOOLTIP = "Saved in this browser only. Other members of the Workspace can't see them."
export const getSpaceContactsTooltip = (spaceName: string): string =>
  `Shared with everyone in ${spaceName}. Only Workspace admins can add or change these contacts.`
export const FALLBACK_SPACE_NAME = 'your Workspace'

export const IDENTICON_SIZE = 24
export const getAllowlistAccountLabel = (name: string, chainName: string): string => `${name} on ${chainName}`

export const ALLOWLIST_UNAVAILABLE_ERROR = 'Allowlists are not available on this chain.'
export const ZERO_ADDRESS_RECIPIENT_ERROR = "The zero address can't be an allowlist recipient."
export const TOO_MANY_CONFIGURATIONS_ERROR = 'This allowlist is too large. Remove some tokens or recipients.'
export const TOO_MANY_RECIPIENTS_ERROR = 'A token has too many recipients. Remove some recipients.'
export const TRANSACTION_TOO_LARGE_ERROR =
  'This allowlist is too large for one transaction. Remove some tokens or recipients.'
export const REMOVAL_TOO_LARGE_ERROR =
  'This allowlist would be too large to remove later. Remove some tokens or recipients.'
export const EMPTY_ALLOWLIST_ERROR = 'Select at least one token and one recipient.'
export const GUARD_READ_ERROR = "Couldn't check the Safe's policy guard. Try again."
export const GUARD_UNAVAILABLE_ERROR = 'Allowlists are not available on this chain.'
export const GUARD_NOT_SUPPORTED_ERROR = "This Safe account's guard setup doesn't support allowlists."

export const REVIEW_ACCOUNT_LABEL = 'Applies to'
export const REVIEW_TOKEN_LABEL = 'Token'
export const getReviewRecipientsLabel = (count: number): string => `Allowed recipients (${count})`
export const getNextSignersText = (names: string): string =>
  `${names} will be asked to sign next. Nothing changes until it's executed.`
export const getSetupDelayText = (delaySeconds: number): string =>
  delaySeconds === 0
    ? 'After the setup, every change or removal of this allowlist can be applied immediately.'
    : `After the setup, every change or removal of this allowlist waits ${formatPolicyChangeDelay(delaySeconds)} before it can be applied.`
export const SETUP_DELAY_LOAD_ERROR_TEXT = 'Could not load how long later changes of this allowlist wait.'
export const CONFIGURATION_MISMATCH_TITLE = "The rules from the server don't match this transaction"
export const CONFIGURATION_MISMATCH_DESCRIPTION = "Don't sign it, and contact support."
export const CONFIGURATION_UNAVAILABLE_TITLE = "The rules of this transaction can't be shown"
export const CONFIGURATION_UNAVAILABLE_DESCRIPTION =
  'No configurations were found for this root. Sign only if you know what it changes.'
export const CANCEL_CONFIGURATION_MISMATCH_TITLE = "The rules from the server don't match this cancel"
export const CANCEL_CONFIGURATION_MISMATCH_DESCRIPTION =
  "The rules of the change can't be shown. The cancel only withdraws the root listed below, and the current rules stay in force."

export const POLICY_GUARD_NAME = 'SafePolicyGuard'
export const TOKEN_CALLBACK_HANDLER_NAME = 'TokenCallbackHandler'
export const RULE_DELEGATE_CALL_LABEL = 'Delegate call'
export const POLICY_LABELS = {
  erc20: 'Token withdraw allowlist',
  erc20Revoke: 'Token withdraw allowlist',
  native: 'Native transfers',
  allow: 'Allow everything else',
  allowCall: 'Always allowed',
  deny: 'Block everything else',
  multiSend: 'Batched transactions',
  reject: 'Reject transactions',
  removal: 'None, the rule is deleted',
  unknown: 'Other policy',
} as const
export const REJECT_RULE_DESCRIPTION = 'Lets the signers reject a queued transaction.'
export const SAFE_SETTER_LABELS = {
  setGuard: 'Change guard',
  setModuleGuard: 'Change module guard',
  setFallbackHandler: 'Change fallback handler',
} as const
export const SAFE_SETTER_RULE_DESCRIPTIONS = {
  added: 'Allowed, so the guard can be taken off',
  removed: 'Cleared, in case an earlier allowlist allowed it',
} as const
export const FALLBACK_TARGET_NAME = 'Any address'

export const REVIEW_FALLBACK_LABEL = 'Every other action'
export const BLOCKED_LABEL = 'Blocked'

export const SAVE_CONFIGURATION_ERROR =
  "The transaction is created, but the allowlist couldn't be saved, so this change can't be applied. Reject the transaction if it's still queued, then make the change again."

export const RETRY_LABEL = 'Retry'

export const REMOVE_REVIEW_STEP_TITLE = 'Remove allowlist'
export const REMOVE_ALLOWLIST_LABEL = 'Remove allowlist'
export const REMOVE_SUMMARY_TITLE = 'Request to remove the allowlist.'
export const removeSummaryDescription = (changeDelay: string): string =>
  `After ${changeDelay}, a second transaction needs to be executed to delete its rules, and a third to take the guard off. Until the second one is executed, the allowlist stays active.`
export const APPLY_REMOVAL_REVIEW_STEP_TITLE = 'Apply removal'
export const APPLY_REMOVAL_SUMMARY_TITLE = 'Apply the removal to delete the allowlist.'
export const applyRemovalSummaryDescription = (missingSlot?: GuardSlotName): string =>
  `The waiting period is over. Once this transaction is executed, the allowlist's rules are deleted and the guard can be removed. Until it is, ${guardRemovalConsequence(missingSlot)}.`
export const REMOVE_GUARD_REVIEW_STEP_TITLE = 'Remove guard'
export const REMOVE_GUARD_SUMMARY_TITLE = 'Take the Safe policy guard off.'
export const REMOVE_GUARD_SUMMARY_DESCRIPTION =
  'Once this transaction is executed, transactions are no longer checked against a policy. You can set up a new allowlist at any time.'
export const REPLACED_FALLBACK_HANDLER_TITLE = {
  setup: 'The setup replaces the fallback handler',
  guardRemoval: 'This transaction replaces the fallback handler',
} as const
export const REPLACED_FALLBACK_HANDLER_LEAD = 'This Safe account uses this fallback handler:'
export const REPLACED_FALLBACK_HANDLER_TAIL = {
  setup: `The setup replaces it with the ${TOKEN_CALLBACK_HANDLER_NAME}, and the removal does not bring it back.`,
  guardRemoval:
    'Removing the guard replaces it with the default CompatibilityFallbackHandler. If you still need your current one, set it up again after the removal.',
} as const

export const APPLY_REVIEW_STEP_TITLE = 'Apply allowlist'
export const APPLY_SUMMARY_TITLE = 'Apply the allowlist to turn it on.'
export const APPLY_SUMMARY_DESCRIPTION =
  'The waiting period is over. Once this transaction is executed, every transfer of an allowlisted token is checked against it.'

export const CANCEL_SUMMARY_TITLE = {
  edit: 'Cancel the requested edit of the allowlist.',
  removal: 'Cancel the requested removal of the allowlist.',
} as const
export const CANCEL_SUMMARY_DESCRIPTION = {
  edit: 'The current rules stay in force. The edit is cancelled once this transaction is executed.',
  removal: 'The current rules stay in force. The removal is cancelled once this transaction is executed.',
} as const
export const CANCEL_SAME_NONCE_NOTE = 'Only one of the apply and the cancel can be executed.'
export const INVALIDATED_ROOT_LABEL = {
  edit: 'Root of the edit',
  removal: 'Root of the removal',
} as const
export const UNKNOWN_ROOT_LABEL = 'Root'

export const EDIT_LABEL = 'Edit'
export const getEditSummaryTitle = (account: string): string => `You're editing the allowlist on ${account}.`
export const EDIT_SUMMARY_DESCRIPTION = 'Anything you deselect will be blocked once the change applies.'
export const EDIT_SUMMARY_DETAILS = 'Any signer or proposer can start a cancel before the change applies.'
export const EDIT_SAFE_LOAD_ERROR_TEXT = 'Could not load this Safe account.'
export const getEditReviewDescription = (delay: string): string =>
  `Check the details below before you sign. This starts a ${delay} wait, and a second transaction will be needed to apply the changes to the policy.`
