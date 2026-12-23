import { FEATURES } from '@safe-global/utils/utils/chains'
import { gatedDynamic } from '@/utils/gatedDynamic'
import type { RequestedConfigurationsProps } from '../../components/Policies/PolicyGuardRules/RequestedConfigurations'

const RequestedConfigurations = gatedDynamic<RequestedConfigurationsProps>(
  FEATURES.POLICY_RECIPIENT_ALLOWLIST,
  () => import('../../components/Policies/PolicyGuardRules/RequestedConfigurations'),
)

export default RequestedConfigurations
