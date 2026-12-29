import type { ReactElement, ReactNode } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import {
  SETUP_FALLBACK_HANDLER_LEAD,
  SETUP_FALLBACK_HANDLER_TAIL,
  SETUP_FALLBACK_HANDLER_TITLE,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'

type SetupFallbackHandlerWarningProps = {
  /** The app's identity row for the fallback handler that the setup replaces */
  identity: ReactNode
}

const SetupFallbackHandlerWarning = ({ identity }: SetupFallbackHandlerWarningProps): ReactElement => (
  <StatusAlert
    tone="warning"
    title={SETUP_FALLBACK_HANDLER_TITLE}
    description={
      <span className="flex flex-col gap-1">
        <span>{SETUP_FALLBACK_HANDLER_LEAD}</span>
        {identity}
        <span>{SETUP_FALLBACK_HANDLER_TAIL}</span>
      </span>
    }
    data-testid="setup-fallback-handler-warning"
  />
)

export default SetupFallbackHandlerWarning
