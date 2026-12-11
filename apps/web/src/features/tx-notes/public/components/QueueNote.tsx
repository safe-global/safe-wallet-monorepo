import { FEATURES } from '@safe-global/utils/utils/chains'
import { gatedDynamic } from '@/utils/gatedDynamic'

const QueueNote = gatedDynamic(FEATURES.TX_NOTES, () => import('../../components/QueueNote'))

export default QueueNote
