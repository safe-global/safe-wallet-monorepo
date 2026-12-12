import { FEATURES } from '@safe-global/utils/utils/chains'
import { gatedDynamic } from '@/utils/gatedDynamic'

const SafeProPlansPage = gatedDynamic(FEATURES.SAFE_PRO_PLANS_PAGE, () => import('../../components/SafeProPlans'))

export default SafeProPlansPage
