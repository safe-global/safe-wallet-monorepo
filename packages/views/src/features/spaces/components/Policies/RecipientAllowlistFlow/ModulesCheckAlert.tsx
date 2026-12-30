import type { ReactElement } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import {
  MODULES_LOAD_ERROR_TEXT,
  MODULES_LOADING_TEXT,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import LoadErrorAlert from './LoadErrorAlert'

export type ModulesCheckAlertProps = {
  isError: boolean
  onRetry: () => void
}

/** Shown in place of the blocked modules until they are known. */
const ModulesCheckAlert = ({ isError, onRetry }: ModulesCheckAlertProps): ReactElement =>
  isError ? (
    <LoadErrorAlert message={MODULES_LOAD_ERROR_TEXT} onRetry={onRetry} data-testid="allowlist-modules-error" />
  ) : (
    <StatusAlert tone="loading" title={MODULES_LOADING_TEXT} data-testid="allowlist-modules-loading" />
  )

export default ModulesCheckAlert
