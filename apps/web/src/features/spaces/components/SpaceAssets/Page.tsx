import SpaceAssetsHeader from '@safe-global/views/features/spaces/components/SpaceAssets/SpaceAssetsHeader'
import { useDarkMode } from '@/hooks/useDarkMode'
import { cn } from '@safe-global/views/utils/cn'
import { useExportWorkspaceReport } from '../../hooks/useExportWorkspaceReport'
import AuthState from '../AuthState'
import SpaceAssets from './SpaceAssets'

export default function SpaceAssetsPage({ spaceId }: { spaceId: string }) {
  const isDarkMode = useDarkMode()
  const { exportReport, isExporting, error } = useExportWorkspaceReport(spaceId)

  return (
    <AuthState spaceId={spaceId}>
      <div className={cn('shadcn-scope', isDarkMode && 'dark')}>
        <SpaceAssetsHeader onExport={exportReport} isExporting={isExporting} exportError={!!error} />

        <SpaceAssets key={spaceId} />
      </div>
    </AuthState>
  )
}
