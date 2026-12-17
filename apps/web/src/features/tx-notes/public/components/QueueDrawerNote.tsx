import { FEATURES } from '@safe-global/utils/utils/chains'
import { gatedDynamic } from '@/utils/gatedDynamic'

const QueueDrawerNote = gatedDynamic(FEATURES.TX_NOTES, () => import('../../components/QueueDrawerNote'))

export default QueueDrawerNote
