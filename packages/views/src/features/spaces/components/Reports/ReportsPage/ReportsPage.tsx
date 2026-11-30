import { useState, type ReactElement } from 'react'

import { BalanceStatementDialog } from '../BalanceStatementDialog'
import { BalanceSummaryCard } from '../BalanceSummaryCard'
import { ReportsHeader } from '../ReportsHeader'
import { ReportsNotices } from '../ReportsNotices'
import { ReportsTable } from '../ReportsTable'
import { ReportsUnavailable } from '../ReportsUnavailable'
import type { BalanceStatement, ReportBar, ReportCurrencyOption, ReportRow, ReportsNotice } from '../types'

export type ReportsPageProps = {
  currency: string
  currencies: ReportCurrencyOption[]
  total: string
  totalCopyValue: string
  copiedValue?: string
  bars: ReportBar[]
  rows: ReportRow[]
  unavailable?: { title: string; description: string; actionLabel?: string }
  exportError?: string
  planNotice?: ReportsNotice
  unreadNotice?: ReportsNotice
  exportingRowId?: string
  statement?: BalanceStatement
  onCurrencyChange: (currency: string) => void
  onCopy: (value: string) => void
  onExport: (id: string) => void
  onCloseStatement: () => void
  onDownload: () => void
  onChoosePlan: () => void
  onRetry: () => void
  onUnavailableAction: () => void
}

export const ReportsPage = ({
  currency,
  currencies,
  total,
  totalCopyValue,
  copiedValue,
  bars,
  rows,
  unavailable,
  exportError,
  planNotice,
  unreadNotice,
  exportingRowId,
  statement,
  onCurrencyChange,
  onCopy,
  onExport,
  onCloseStatement,
  onDownload,
  onChoosePlan,
  onRetry,
  onUnavailableAction,
}: ReportsPageProps): ReactElement => {
  const [openRowId, setOpenRowId] = useState<string>()

  return (
    <div className="flex flex-col gap-6">
      <ReportsHeader
        currency={unavailable ? undefined : currency}
        currencies={currencies}
        onCurrencyChange={onCurrencyChange}
      />

      {unavailable ? (
        <ReportsUnavailable {...unavailable} onAction={onUnavailableAction} />
      ) : (
        <>
          <ReportsNotices
            exportError={exportError}
            planNotice={planNotice}
            unreadNotice={unreadNotice}
            onChoosePlan={onChoosePlan}
            onRetry={onRetry}
          />
          <BalanceSummaryCard
            total={total}
            totalCopyValue={totalCopyValue}
            copiedValue={copiedValue}
            bars={bars}
            onSelectBar={setOpenRowId}
            onCopy={onCopy}
          />
          <ReportsTable
            rows={rows}
            openRowId={openRowId}
            exportingRowId={exportingRowId}
            copiedValue={copiedValue}
            onToggleRow={(id) => setOpenRowId(id === openRowId ? undefined : id)}
            onExport={onExport}
            onCopy={onCopy}
          />
          <BalanceStatementDialog
            statement={statement}
            copiedValue={copiedValue}
            onClose={onCloseStatement}
            onDownload={onDownload}
            onCopy={onCopy}
          />
        </>
      )}
    </div>
  )
}
