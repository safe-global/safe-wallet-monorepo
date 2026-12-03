import { useState, type ReactElement } from 'react'
import { Download, TriangleAlert } from 'lucide-react'

import { Button } from '@safe-global/views/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@safe-global/views/components/ui/empty'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { Spinner } from '@safe-global/views/components/ui/spinner'
import { Typography } from '@safe-global/views/components/ui/typography'
import { TotalValueElement } from '@safe-global/views/features/spaces/components/TotalValueElement'

import { CopyValueButton } from './CopyValueButton'
import { ReportBreakdown } from './ReportBreakdown'
import { ReportExportDialog } from './ReportExportDialog'
import { ReportsNotices } from './ReportsNotices'
import { ReportsUnavailable } from './ReportsUnavailable'
import type { ReportsNowStatus, ReportsNowView } from './types'

export type ReportsNowPageProps = {
  status: ReportsNowStatus
  report?: ReportsNowView
  isRetrying?: boolean
  copiedValue?: string
  onRetry: () => void
  onCopy: (value: string) => void
  onDownload: () => void
}

const SKELETON_ROWS = 4

const LoadingBreakdown = (): ReactElement => (
  <div className="flex flex-col gap-4" data-testid="reports-loading">
    <Skeleton className="h-9 w-64" />
    {Array.from({ length: SKELETON_ROWS }, (_, index) => (
      <div key={index} className="flex items-center justify-between gap-4">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-24" />
      </div>
    ))}
  </div>
)

const LoadError = ({ isRetrying, onRetry }: Pick<ReportsNowPageProps, 'isRetrying' | 'onRetry'>): ReactElement => (
  <Empty className="rounded-xl bg-card" data-testid="reports-error">
    <EmptyHeader>
      <EmptyMedia variant="icon">
        <TriangleAlert />
      </EmptyMedia>
      <EmptyTitle>Couldn&apos;t load the report</EmptyTitle>
      <EmptyDescription>Check your connection and try again.</EmptyDescription>
    </EmptyHeader>
    <EmptyContent>
      <Button variant="outline" size="sm" disabled={isRetrying} onClick={onRetry}>
        {isRetrying && <Spinner data-icon="inline-start" />}
        Try again
      </Button>
    </EmptyContent>
  </Empty>
)

export const ReportsNowPage = ({
  status,
  report,
  isRetrying,
  copiedValue,
  onRetry,
  onCopy,
  onDownload,
}: ReportsNowPageProps): ReactElement => {
  const [isExportOpen, setExportOpen] = useState(false)
  const isReady = status === 'ready' && report !== undefined
  const isLoading = status === 'loading'

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Typography variant="h2" className="font-bold leading-[1] tracking-tight">
          Reports
        </Typography>
        {(isReady || isLoading) && (
          <Button size="action" disabled={!isReady} onClick={() => setExportOpen(true)}>
            <Download data-icon="inline-start" />
            Export CSV
          </Button>
        )}
      </div>

      {status === 'error' && <LoadError isRetrying={isRetrying} onRetry={onRetry} />}

      {status === 'empty' && <ReportsUnavailable />}

      {(isReady || isLoading) && (
        <>
          {report && <ReportsNotices unreadNotice={report.unreadNotice} isRetrying={isRetrying} onRetry={onRetry} />}

          <div className="flex flex-col gap-2 rounded-xl bg-card px-6 py-5">
            <div className="flex items-end gap-1">
              <TotalValueElement value={report?.total ?? ''} loading={!isReady} />
              {report?.totalCopyValue && (
                <CopyValueButton
                  value={report.totalCopyValue}
                  label="Copy total value"
                  copiedValue={copiedValue}
                  onCopy={onCopy}
                />
              )}
            </div>
            {report ? (
              <Typography variant="paragraph-small" color="muted">
                {report.asOf}
              </Typography>
            ) : (
              <Skeleton className="h-4 w-28" />
            )}
          </div>

          <div className="rounded-xl bg-card p-4">
            {report ? (
              <ReportBreakdown bySafeAccount={report.bySafeAccount} byAsset={report.byAsset} />
            ) : (
              <LoadingBreakdown />
            )}
          </div>
        </>
      )}

      {report && (
        <ReportExportDialog
          open={isReady && isExportOpen}
          preview={report.exportPreview}
          copiedValue={copiedValue}
          onClose={() => setExportOpen(false)}
          onDownload={onDownload}
          onCopy={onCopy}
        />
      )}
    </div>
  )
}
