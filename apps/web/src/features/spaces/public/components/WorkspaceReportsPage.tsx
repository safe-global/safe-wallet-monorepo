import { FEATURES } from '@safe-global/utils/utils/chains'
import { gatedDynamic } from '@/utils/gatedDynamic'

const WorkspaceReportsPage = gatedDynamic(
  FEATURES.WORKSPACE_REPORTS,
  () => import('../../components/WorkspaceReports/Page'),
)

export default WorkspaceReportsPage
