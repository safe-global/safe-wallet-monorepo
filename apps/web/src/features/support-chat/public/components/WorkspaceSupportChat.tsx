import { FEATURES } from '@safe-global/utils/utils/chains'
import { gatedDynamic } from '@/utils/gatedDynamic'

const WorkspaceSupportChat = gatedDynamic(FEATURES.SUPPORT_CHAT, () => import('../../components/WorkspaceSupportChat'))

export default WorkspaceSupportChat
