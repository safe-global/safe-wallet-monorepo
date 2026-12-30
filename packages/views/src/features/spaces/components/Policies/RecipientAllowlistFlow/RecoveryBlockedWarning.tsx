import type { ReactElement } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import {
  RECOVERY_BLOCKED_DESCRIPTION,
  RECOVERY_BLOCKED_TITLE,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'

const RecoveryBlockedWarning = (): ReactElement => (
  <StatusAlert
    tone="warning"
    title={RECOVERY_BLOCKED_TITLE}
    description={RECOVERY_BLOCKED_DESCRIPTION}
    data-testid="recovery-blocked-warning"
  />
)

export default RecoveryBlockedWarning
