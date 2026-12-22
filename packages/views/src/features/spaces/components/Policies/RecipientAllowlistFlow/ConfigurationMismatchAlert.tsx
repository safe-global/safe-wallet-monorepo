import type { ReactElement } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import {
  CANCEL_CONFIGURATION_MISMATCH_DESCRIPTION,
  CANCEL_CONFIGURATION_MISMATCH_TITLE,
  CONFIGURATION_MISMATCH_DESCRIPTION,
  CONFIGURATION_MISMATCH_TITLE,
} from './constants'

type ConfigurationMismatchAlertProps = {
  /** A cancel only withdraws a root, so it warns without telling the signer not to sign. */
  of?: 'request' | 'cancel'
}

/** The rules from CGW don't hash to the root of the transaction, so they are not what the signer approves or stops. */
const ConfigurationMismatchAlert = ({ of = 'request' }: ConfigurationMismatchAlertProps): ReactElement => (
  <StatusAlert
    tone={of === 'cancel' ? 'warning' : 'error'}
    title={of === 'cancel' ? CANCEL_CONFIGURATION_MISMATCH_TITLE : CONFIGURATION_MISMATCH_TITLE}
    description={of === 'cancel' ? CANCEL_CONFIGURATION_MISMATCH_DESCRIPTION : CONFIGURATION_MISMATCH_DESCRIPTION}
    data-testid="allowlist-configuration-mismatch"
  />
)

export default ConfigurationMismatchAlert
