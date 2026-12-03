import type { ReactElement } from 'react'
import { Lock } from 'lucide-react'

import { Typography } from '@safe-global/views/components/ui/typography'

import { BalanceStatementDialog } from '../BalanceStatementDialog'
import { BalanceSummaryCard } from '../BalanceSummaryCard'
import { ReportsEmpty } from '../ReportsEmpty'
import { ReportsHeader } from '../ReportsHeader'
import { ReportsLoadFailed } from '../ReportsLoadFailed'
import { ReportsLocked } from '../ReportsLocked'
import { ReportsNotices } from '../ReportsNotices'
import { ReportsSkeleton } from '../ReportsSkeleton'
import { ReportsTable } from '../ReportsTable'
import type { BalanceStatement, BreakdownView, ReportChart, ReportRow, ReportsNotice } from '../types'

export type ReportsPageProps = {
  status: 'ready' | 'loading' | 'failed' | 'empty' | 'locked'
  currency: string
  isAdmin: boolean
  total: string
  totalCopyValue: string
  chart: ReportChart
  rows: ReportRow[]
  lockNote?: string
  planNotice?: ReportsNotice
  unreadNotice?: ReportsNotice
  exportError?: string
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
      planNotice={props.planNotice}
      unreadNotice={props.unreadNotice}
      onChoosePlan={props.onChoosePlan}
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
        breakdownView={props.breakdownView}
        openSafeLineIds={props.openSafeLineIds}
        exportingRowId={props.exportingRowId}
        onToggleRow={props.onToggleRow}
        onBreakdownViewChange={props.onBreakdownViewChange}
        onToggleSafeLine={props.onToggleSafeLine}
        onExport={props.onExport}
        onCopy={props.onCopy}
      />
      {props.lockNote && (
        <Typography variant="paragraph-small" color="muted" as="p" className="flex items-center gap-2">
          <Lock className="size-3.5" />
          {props.lockNote}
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

export const ReportsPage = (props: ReportsPageProps): ReactElement => {
  const { status } = props
  const hasReport = status === 'ready' || status === 'loading'

  return (
    <div className="flex flex-col gap-6">
      <ReportsHeader
        currency={hasReport ? props.currency : undefined}
        canChangeCurrency={props.isAdmin}
        onChangeCurrency={props.onChangeCurrency}
      />
      {status === 'locked' && <ReportsLocked canChoosePlan={props.isAdmin} onChoosePlan={props.onChoosePlan} />}
      {status === 'empty' && <ReportsEmpty canAddAccounts={props.isAdmin} onAddAccounts={props.onAddAccounts} />}
      {status === 'failed' && <ReportsLoadFailed onReload={props.onReload} />}
      {status === 'loading' && <ReportsSkeleton />}
      {status === 'ready' && <ReportBody {...props} />}
    </div>
  )
}
