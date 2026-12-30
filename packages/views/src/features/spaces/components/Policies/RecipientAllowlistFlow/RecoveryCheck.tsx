import type { ReactElement, ReactNode } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import {
  RECOVERY_LOAD_ERROR_TEXT,
  RECOVERY_LOADING_TEXT,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import LoadErrorAlert from './LoadErrorAlert'

export type RecoveryCheckProps = {
  /** Undefined until it is known */
  blocksRecovery?: boolean
  isError: boolean
  onRetry: () => void
  /** Shown when the allowlist blocks account recovery */
  children: ReactNode
}

const RecoveryCheck = ({ blocksRecovery, isError, onRetry, children }: RecoveryCheckProps): ReactElement | null => {
  if (blocksRecovery !== undefined) {
    return blocksRecovery ? <>{children}</> : null
  }
  return isError ? (
    <LoadErrorAlert message={RECOVERY_LOAD_ERROR_TEXT} onRetry={onRetry} data-testid="recovery-check-error" />
  ) : (
    <StatusAlert tone="loading" title={RECOVERY_LOADING_TEXT} data-testid="recovery-check-loading" />
  )
}

export default RecoveryCheck
