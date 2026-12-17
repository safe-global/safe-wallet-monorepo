import type { ReactElement } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import { CONFIGURATION_MISMATCH_DESCRIPTION, CONFIGURATION_MISMATCH_TITLE } from './constants'

/** The rules from CGW don't hash to the root the transaction requests, so they are not what the signer approves. */
const ConfigurationMismatchAlert = (): ReactElement => (
  <StatusAlert
    tone="error"
    title={CONFIGURATION_MISMATCH_TITLE}
    description={CONFIGURATION_MISMATCH_DESCRIPTION}
    data-testid="allowlist-configuration-mismatch"
  />
)

export default ConfigurationMismatchAlert
