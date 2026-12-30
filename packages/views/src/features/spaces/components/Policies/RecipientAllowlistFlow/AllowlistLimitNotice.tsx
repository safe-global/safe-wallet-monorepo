import type { ReactElement } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import {
  NO_MORE_RECIPIENTS_TEXT,
  NO_MORE_TOKENS_OR_RECIPIENTS_TEXT,
  NO_MORE_TOKENS_TEXT,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'

type AllowlistLimitNoticeProps = {
  /** Why the allowlist is too large, shown instead of what can no longer be added. */
  sizeError?: string
  canAddToken: boolean
  canAddRecipients: boolean
}

const getLimitText = (canAddToken: boolean, canAddRecipients: boolean): string | undefined => {
  if (canAddToken) {
    return canAddRecipients ? undefined : NO_MORE_RECIPIENTS_TEXT
  }
  return canAddRecipients ? NO_MORE_TOKENS_TEXT : NO_MORE_TOKENS_OR_RECIPIENTS_TEXT
}

const AllowlistLimitNotice = ({
  sizeError,
  canAddToken,
  canAddRecipients,
}: AllowlistLimitNoticeProps): ReactElement | null => {
  if (sizeError) {
    return <StatusAlert tone="error" description={sizeError} data-testid="allowlist-size-error" />
  }
  const limitText = getLimitText(canAddToken, canAddRecipients)
  return limitText ? <StatusAlert tone="warning" description={limitText} data-testid="allowlist-limit-warning" /> : null
}

export default AllowlistLimitNotice
