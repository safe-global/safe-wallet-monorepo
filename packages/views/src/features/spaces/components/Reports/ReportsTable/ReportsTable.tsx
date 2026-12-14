import { Fragment, type ReactElement, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, Download, Info, Lock } from 'lucide-react'

import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { Spinner } from '@safe-global/views/components/ui/spinner'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@safe-global/views/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { Typography } from '@safe-global/views/components/ui/typography'

import { ChangeValue } from '@safe-global/views/features/spaces/components/Reports/ChangeValue/ChangeValue'
import { lockedCurrencyHint } from '@safe-global/views/features/spaces/components/Reports/copy'
import { CopyableValue } from '@safe-global/views/features/spaces/components/Reports/CopyValueButton/CopyableValue'
import { ReportBreakdownRows } from '@safe-global/views/features/spaces/components/Reports/ReportBreakdownRows/ReportBreakdownRows'
import { RowToggle, rowClickProps } from '@safe-global/views/features/spaces/components/Reports/RowToggle'
import type { BreakdownView, ReportRow } from '@safe-global/views/features/spaces/components/Reports/types'

/** Fixed column widths: nothing shifts when a row opens or the breakdown view switches. */
export const ReportsTableFrame = ({ children }: { children: ReactNode }): ReactElement => (
  <div className="rounded-xl bg-card pb-2">
    <Table variant="panel" className="min-w-225 table-fixed max-md:min-w-0 max-md:table-auto">
      <colgroup>
        <col />
        <col className="w-30 max-md:w-auto" />
        <col className="w-25 max-md:w-auto" />
        <col className="w-54 max-md:w-auto" />
        <col className="w-45 max-md:w-auto" />
        <col className="w-40 max-xl:w-19 max-md:w-auto" />
      </colgroup>
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          <TableHead className="text-center max-md:hidden">Safe accounts</TableHead>
          <TableHead className="max-md:hidden">Currency</TableHead>
          <TableHead className="text-right max-md:hidden">Change</TableHead>
          <TableHead className="pr-11 text-right">
            <span className="inline-flex items-center gap-1">
              Total balance
              <Tooltip>
                <TooltipTrigger render={<span tabIndex={0} aria-label="Month-end prices are taken at midnight UTC." />}>
                  <Info className="size-3.5" />
                </TooltipTrigger>
                <TooltipContent>Month-end prices are taken at midnight UTC.</TooltipContent>
              </Tooltip>
            </span>
          </TableHead>
          <TableHead />
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  </div>
)

const CurrencyCell = ({ row }: { row: ReportRow }): ReactElement =>
  row.isCurrencyLocked ? (
    <Tooltip>
      <TooltipTrigger render={<Badge variant="subtle" />}>
        {row.currency}
        <Lock />
        <span className="sr-only">locked</span>
      </TooltipTrigger>
      <TooltipContent>{lockedCurrencyHint(row.currency)}</TooltipContent>
    </Tooltip>
  ) : (
    <Typography variant="paragraph-small-medium">{row.currency}</Typography>
  )

export const ReportsTable = ({
  rows,
  openRowId,
  loadingRowId,
  isBreakdownFailed = false,
  breakdownView,
  openSafeLineIds,
  exportingRowId,
  onToggleRow,
  onBreakdownViewChange,
  onToggleSafeLine,
  onExport,
  onCopy,
}: {
  rows: ReportRow[]
  openRowId?: string
  loadingRowId?: string
  isBreakdownFailed?: boolean
  breakdownView: BreakdownView
  openSafeLineIds: string[]
  exportingRowId?: string
  onToggleRow: (id: string) => void
  onBreakdownViewChange: (view: BreakdownView) => void
  onToggleSafeLine: (id: string) => void
  onExport: (id: string) => void
  onCopy: (value: string) => void
}): ReactElement => (
  <ReportsTableFrame>
    {rows.map((row) => {
      const isOpen = row.id === openRowId
      const isExporting = row.id === exportingRowId
      return (
        <Fragment key={row.id}>
          <TableRow
            className="group/row cursor-pointer"
            data-no-divider={isOpen || undefined}
            {...rowClickProps(() => onToggleRow(row.id))}
          >
            <TableCell>
              <RowToggle isOpen={isOpen} onToggle={() => onToggleRow(row.id)} className="gap-3">
                {isOpen ? (
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                )}
                <Typography variant="paragraph-small-medium" className="truncate">
                  {row.label}
                </Typography>
              </RowToggle>
            </TableCell>
            <TableCell className="text-center tabular-nums max-md:hidden">{row.safeAccounts}</TableCell>
            <TableCell className="max-md:hidden">
              <CurrencyCell row={row} />
            </TableCell>
            <TableCell className="text-right max-md:hidden">
              <ChangeValue change={row.change} />
            </TableCell>
            <TableCell className="text-right">
              <CopyableValue
                value={row.total}
                copyValue={row.totalCopyValue}
                label={`Copy balance, ${row.label}`}
                onCopy={onCopy}
              />
            </TableCell>
            <TableCell className="text-right">
              <Button
                variant="outline"
                size="sm"
                title="Export CSV"
                aria-label={`Export CSV, ${row.label}`}
                disabled={exportingRowId !== undefined}
                onClick={(event) => {
                  event.stopPropagation()
                  onExport(row.id)
                }}
              >
                {isExporting ? <Spinner /> : <Download />}
                {isExporting ? 'Preparing' : <span className="max-xl:hidden">Export CSV</span>}
              </Button>
            </TableCell>
          </TableRow>
          {isOpen && (
            <ReportBreakdownRows
              bySafeAccount={row.bySafeAccount}
              byAsset={row.byAsset}
              isLoading={row.id === loadingRowId}
              isFailed={isBreakdownFailed}
              view={breakdownView}
              openSafeLineIds={openSafeLineIds}
              onViewChange={onBreakdownViewChange}
              onToggleSafeLine={onToggleSafeLine}
              onCopy={onCopy}
            />
          )}
        </Fragment>
      )
    })}
  </ReportsTableFrame>
)
