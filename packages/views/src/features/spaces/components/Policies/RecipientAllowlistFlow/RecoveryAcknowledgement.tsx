import type { ReactElement } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import { AcknowledgementBox } from '@safe-global/views/features/spaces/components/Policies/PolicyIntroDialog'
import {
  RECOVERY_BLOCKED_ACKNOWLEDGEMENT,
  RECOVERY_BLOCKED_DESCRIPTION,
  RECOVERY_BLOCKED_TITLE,
  RECOVERY_LOAD_ERROR_TEXT,
  RECOVERY_LOADING_TEXT,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import LoadErrorAlert from './LoadErrorAlert'

export type RecoveryAcknowledgementProps = {
  /** Undefined until it is known */
  hasRecovery?: boolean
  isError: boolean
  onRetry: () => void
  isAcknowledged: boolean
  onAcknowledgedChange: (isAcknowledged: boolean) => void
}

const RecoveryAcknowledgement = ({
  hasRecovery,
  isError,
  onRetry,
  isAcknowledged,
  onAcknowledgedChange,
}: RecoveryAcknowledgementProps): ReactElement | null => {
  if (isError) {
    return <LoadErrorAlert message={RECOVERY_LOAD_ERROR_TEXT} onRetry={onRetry} data-testid="recovery-check-error" />
  }
  if (hasRecovery === undefined) {
    return <StatusAlert tone="loading" title={RECOVERY_LOADING_TEXT} data-testid="recovery-check-loading" />
  }
  if (!hasRecovery) {
    return null
  }
  const warning = (
    <StatusAlert
      tone="warning"
      title={RECOVERY_BLOCKED_TITLE}
      description={RECOVERY_BLOCKED_DESCRIPTION}
      data-testid="recovery-blocked-warning"
    />
  )
  return (
    <AcknowledgementBox
      acknowledgement={{ summary: warning, label: RECOVERY_BLOCKED_ACKNOWLEDGEMENT }}
      isAcknowledged={isAcknowledged}
      onAcknowledgedChange={onAcknowledgedChange}
    />
  )
}

export default RecoveryAcknowledgement
