import { AUTHENTICATED_SUPPORT_ENABLED } from '@/config/constants'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { gatedDynamic } from '@/utils/gatedDynamic'

const WorkspaceSupportChat = gatedDynamic(FEATURES.SUPPORT_CHAT, () =>
  AUTHENTICATED_SUPPORT_ENABLED
    ? import('../../components/WorkspaceSupportChat')
    : import('../../components/LegacySupportChat'),
)

export default WorkspaceSupportChat
