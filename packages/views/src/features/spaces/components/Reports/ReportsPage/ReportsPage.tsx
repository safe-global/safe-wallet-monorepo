import type { ReactElement } from 'react'
import { Lock } from 'lucide-react'

import { Typography } from '@safe-global/views/components/ui/typography'

import { BalanceStatementDialog } from '@safe-global/views/features/spaces/components/Reports/BalanceStatementDialog/BalanceStatementDialog'
import { BalanceSummaryCard } from '@safe-global/views/features/spaces/components/Reports/BalanceSummaryCard/BalanceSummaryCard'
import { ReportsEmpty } from '@safe-global/views/features/spaces/components/Reports/ReportsEmpty/ReportsEmpty'
import { ReportsHeader } from '@safe-global/views/features/spaces/components/Reports/ReportsHeader/ReportsHeader'
import { ReportsLoadFailed } from '@safe-global/views/features/spaces/components/Reports/ReportsLoadFailed/ReportsLoadFailed'
import { ReportsLocked } from '@safe-global/views/features/spaces/components/Reports/ReportsLocked/ReportsLocked'
import { ReportsNotices } from '@safe-global/views/features/spaces/components/Reports/ReportsNotices/ReportsNotices'
import { ReportsSkeleton } from '@safe-global/views/features/spaces/components/Reports/ReportsSkeleton/ReportsSkeleton'
import { ReportsTable } from '@safe-global/views/features/spaces/components/Reports/ReportsTable/ReportsTable'
import { PAST_MONTH_ENDS_NOTE } from '@safe-global/views/features/spaces/components/Reports/copy'
import type {
  BalanceStatement,
  BreakdownView,
  ReportChart,
  ReportRow,
  ReportsError,
  UnreadSafeAccounts,
} from '@safe-global/views/features/spaces/components/Reports/types'

export type ReportsPageProps = {
  status: 'ready' | 'loading' | 'failed' | 'rateLimited' | 'empty' | 'locked'
  currency: string
  canChangeCurrency: boolean
  canChoosePlan: boolean
  canAddAccounts: boolean
  total: string
  totalCopyValue: string
  chart: ReportChart
  rows: ReportRow[]
  hasLockedMonthEnds: boolean
  unread?: UnreadSafeAccounts
  exportError?: ReportsError
  /** A refresh failed while the last loaded report stays on screen. */
  refreshError?: ReportsError
  isBreakdownFailed?: boolean
  openRowId?: string
  loadingRowId?: string
  breakdownView: BreakdownView
  openSafeLineIds: string[]
  exportingRowId?: string
  statement?: BalanceStatement
  onChangeCurrency: () => void
  onCopy: (value: string) => void
  onToggleRow: (id: string) => void
  onSelectPoint: (id: string) => void
  onBreakdownViewChange: (view: BreakdownView) => void
  onToggleSafeLine: (id: string) => void
  onExport: (id: string) => void
  onCloseStatement: () => void
  onDownload: () => void
  onChoosePlan: () => void
  onAddAccounts: () => void
  onRetryUnread: () => void
  onReload: () => void
}

const ReportBody = (props: ReportsPageProps): ReactElement => (
  <>
    <ReportsNotices
      exportError={props.exportError}
      refreshError={props.refreshError}
      isBreakdownFailed={props.isBreakdownFailed}
      unread={props.unread}
      onRetryUnread={props.onRetryUnread}
    />
    <BalanceSummaryCard
      total={props.total}
      totalCopyValue={props.totalCopyValue}
      chart={props.chart}
      onSelectPoint={props.onSelectPoint}
      onCopy={props.onCopy}
    />
    <div className="flex flex-col gap-4">
      <ReportsTable
        rows={props.rows}
        openRowId={props.openRowId}
        loadingRowId={props.loadingRowId}
        isBreakdownFailed={props.isBreakdownFailed}
        breakdownView={props.breakdownView}
        openSafeLineIds={props.openSafeLineIds}
        exportingRowId={props.exportingRowId}
        onToggleRow={props.onToggleRow}
        onBreakdownViewChange={props.onBreakdownViewChange}
        onToggleSafeLine={props.onToggleSafeLine}
        onExport={props.onExport}
        onCopy={props.onCopy}
      />
      {props.hasLockedMonthEnds && (
        <Typography variant="paragraph-small" color="muted" as="p" className="flex items-center gap-2">
          <Lock className="size-3.5" />
          {PAST_MONTH_ENDS_NOTE}
        </Typography>
      )}
    </div>
    <BalanceStatementDialog
      statement={props.statement}
      onClose={props.onCloseStatement}
      onDownload={props.onDownload}
      onCopy={props.onCopy}
    />
  </>
)

const ReportsContent = (props: ReportsPageProps): ReactElement | null => {
  switch (props.status) {
    case 'locked':
      return <ReportsLocked canChoosePlan={props.canChoosePlan} onChoosePlan={props.onChoosePlan} />
    case 'empty':
      return <ReportsEmpty canAddAccounts={props.canAddAccounts} onAddAccounts={props.onAddAccounts} />
    case 'failed':
    case 'rateLimited':
      return <ReportsLoadFailed reason={props.status} onReload={props.onReload} />
    case 'loading':
      return <ReportsSkeleton />
    case 'ready':
      return <ReportBody {...props} />
    default:
      return null
  }
}

export const ReportsPage = (props: ReportsPageProps): ReactElement => {
  const { status } = props
  const hasReport = status === 'ready' || status === 'loading'

  return (
    <div className="flex flex-col gap-6">
      <ReportsHeader
        currency={hasReport ? props.currency : undefined}
        canChangeCurrency={props.canChangeCurrency}
        onChangeCurrency={props.onChangeCurrency}
      />
      <ReportsContent {...props} />
    </div>
  )
}
