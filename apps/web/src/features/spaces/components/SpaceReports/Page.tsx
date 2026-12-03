import { useState } from 'react'
import { useSpacesReportsGetNowV1Query } from '@safe-global/store/gateway/spaceReports'
import { useSpacesGetOneV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { ReportsNowPage } from '@safe-global/views/features/spaces/components/Reports/ReportsNowPage'
import { cn } from '@safe-global/views/utils/cn'
import { useDarkMode } from '@/hooks/useDarkMode'
import useCopyToClipboard from '@/hooks/useCopyToClipboard'
import { useAppSelector } from '@/store'
import { isAuthenticated } from '@/store/authSlice'
import AuthState from '../AuthState'
import { SPACE_REFRESH_OPTIONS } from '../../hooks/refreshOptions'
import { downloadCsv } from '../../utils/addressBookCsv'
import { toReportCsv } from '../../utils/reportCsv'
import { useReportView } from './useReportView'

const SpaceReports = ({ spaceId }: { spaceId: string }) => {
  const isUserSignedIn = useAppSelector(isAuthenticated)
  const skip = !isUserSignedIn || !spaceId
  const { currentData: space } = useSpacesGetOneV1Query({ id: spaceId }, { skip })
  const {
    currentData: report,
    isError,
    isFetching,
    refetch,
  } = useSpacesReportsGetNowV1Query({ spaceId }, { skip, ...SPACE_REFRESH_OPTIONS })
  const { status, view, labels } = useReportView({ report, hasError: isError, workspaceName: space?.name ?? '' })
  const { copied, copy } = useCopyToClipboard()
  const [copiedValue, setCopiedValue] = useState<string>()

  return (
    <ReportsNowPage
      status={status}
      report={view}
      isRetrying={isFetching}
      copiedValue={copied ? copiedValue : undefined}
      onRetry={refetch}
      onCopy={(value) => {
        setCopiedValue(value)
        void copy(value)
      }}
      onDownload={() => report && view && downloadCsv(view.exportPreview.fileName, toReportCsv(report, labels))}
    />
  )
}

export default function SpaceReportsPage({ spaceId }: { spaceId: string }) {
  const isDarkMode = useDarkMode()

  return (
    <AuthState spaceId={spaceId}>
      <div className={cn('shadcn-scope', isDarkMode && 'dark')}>
        <SpaceReports spaceId={spaceId} />
      </div>
    </AuthState>
  )
}
