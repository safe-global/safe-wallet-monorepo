import { ReportsPage } from '@safe-global/views/features/spaces/components/Reports/ReportsPage/ReportsPage'
import { cn } from '@safe-global/views/utils/cn'
import { useDarkMode } from '@/hooks/useDarkMode'
import AuthState from '../AuthState'
import { useWorkspaceReports } from './useWorkspaceReports'

const WorkspaceReports = ({ spaceId }: { spaceId: string }) => <ReportsPage {...useWorkspaceReports(spaceId)} />

export default function WorkspaceReportsPage({ spaceId }: { spaceId: string }) {
  const isDarkMode = useDarkMode()

  return (
    <AuthState spaceId={spaceId}>
      <div className={cn('shadcn-scope', isDarkMode && 'dark')}>
        <WorkspaceReports spaceId={spaceId} />
      </div>
    </AuthState>
  )
}
