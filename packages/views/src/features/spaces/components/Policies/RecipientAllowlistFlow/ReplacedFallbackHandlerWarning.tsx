import type { ReactElement, ReactNode } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import {
  REPLACED_FALLBACK_HANDLER_LEAD,
  REPLACED_FALLBACK_HANDLER_TAIL,
  REPLACED_FALLBACK_HANDLER_TITLE,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'

type ReplacedFallbackHandlerWarningProps = {
  /** The transaction that replaces the handler: the first setup of an allowlist, or the removal of its guard */
  replacedBy: keyof typeof REPLACED_FALLBACK_HANDLER_TITLE
  /** The app's identity row for the fallback handler that is replaced */
  identity: ReactNode
}

const ReplacedFallbackHandlerWarning = ({
  replacedBy,
  identity,
}: ReplacedFallbackHandlerWarningProps): ReactElement => (
  <StatusAlert
    tone="warning"
    title={REPLACED_FALLBACK_HANDLER_TITLE[replacedBy]}
    description={
      <span className="flex flex-col gap-1">
        <span>{REPLACED_FALLBACK_HANDLER_LEAD}</span>
        {identity}
        <span>{REPLACED_FALLBACK_HANDLER_TAIL[replacedBy]}</span>
      </span>
    }
    data-testid="replaced-fallback-handler-warning"
  />
)

export default ReplacedFallbackHandlerWarning
