import type { ReactElement } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import { CONFIGURATION_UNAVAILABLE_DESCRIPTION, CONFIGURATION_UNAVAILABLE_TITLE } from './constants'

/** The transaction requests a root whose rules the app has not got, so the signer cannot see what they approve. */
const ConfigurationUnavailableAlert = (): ReactElement => (
  <StatusAlert
    tone="warning"
    title={CONFIGURATION_UNAVAILABLE_TITLE}
    description={CONFIGURATION_UNAVAILABLE_DESCRIPTION}
    data-testid="allowlist-configuration-unavailable"
  />
)

export default ConfigurationUnavailableAlert
