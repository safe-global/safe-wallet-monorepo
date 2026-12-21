import { FEATURES } from '@safe-global/utils/utils/chains'
import { gatedDynamic } from '@/utils/gatedDynamic'
import type { PolicyGuardRulesProps } from '../../components/Policies/PolicyGuardRules'

const UnavailableRulesAlert = gatedDynamic<PolicyGuardRulesProps>(
  FEATURES.POLICY_RECIPIENT_ALLOWLIST,
  () => import('../../components/Policies/PolicyGuardRules/UnavailableRulesAlert'),
)

export default UnavailableRulesAlert
