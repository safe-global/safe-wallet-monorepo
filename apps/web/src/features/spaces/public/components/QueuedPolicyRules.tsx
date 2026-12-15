import { FEATURES } from '@safe-global/utils/utils/chains'
import { gatedDynamic } from '@/utils/gatedDynamic'

const QueuedPolicyRules = gatedDynamic(
  FEATURES.POLICY_RECIPIENT_ALLOWLIST,
  () => import('../../components/Policies/QueuedPolicyRules'),
)

export default QueuedPolicyRules
