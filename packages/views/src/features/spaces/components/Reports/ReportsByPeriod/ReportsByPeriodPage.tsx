import type { ReactElement } from 'react'
import { CalendarDays, ChevronDown, ChevronRight, Download, ListFilter, Lock } from 'lucide-react'

import { Button } from '@safe-global/views/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@safe-global/views/components/ui/dropdown-menu'
import { SearchInput } from '@safe-global/views/components/ui/search-input'
import { Spinner } from '@safe-global/views/components/ui/spinner'
import { TableCell, TableRow } from '@safe-global/views/components/ui/table'
import { Typography } from '@safe-global/views/components/ui/typography'
import { ChainLogo } from '@safe-global/views/features/spaces/components/AddressBookV2/ChainLogos'
import type { SpaceAssetsToolbarProps } from '@safe-global/views/features/spaces/components/SpaceAssets/SpaceAssetsToolbar'
import GroupByMenu, { type GroupByOption } from '@safe-global/views/features/spaces/components/SpaceQueue/GroupByMenu'
import FilterChips from '@safe-global/views/features/spaces/components/SpaceQueue/QueueFilters/FilterChips'
import NetworkOptions from '@safe-global/views/features/spaces/components/SpaceQueue/QueueFilters/NetworkOptions'
import SafeOptions from '@safe-global/views/features/spaces/components/SpaceQueue/QueueFilters/SafeOptions'
import type { ChainInfo } from '@safe-global/views/features/spaces/types'
import { cn } from '@safe-global/views/utils/cn'

import { BalanceSummaryCard } from '@safe-global/views/features/spaces/components/Reports/BalanceSummaryCard/BalanceSummaryCard'
import { ChangeValue } from '@safe-global/views/features/spaces/components/Reports/ChangeValue/ChangeValue'
import { PAST_MONTH_ENDS_NOTE } from '@safe-global/views/features/spaces/components/Reports/copy'
import { CopyableValue } from '@safe-global/views/features/spaces/components/Reports/CopyValueButton/CopyableValue'
import {
  ReportBreakdown,
  ReportBreakdownTable,
} from '@safe-global/views/features/spaces/components/Reports/ReportBreakdownRows/ReportBreakdownRows'
import { ReportsHeader } from '@safe-global/views/features/spaces/components/Reports/ReportsHeader/ReportsHeader'
import { CurrencyCell } from '@safe-global/views/features/spaces/components/Reports/ReportsTable/ReportsTable'
import type {
  BreakdownView,
  ReportAssetLine,
  ReportChange,
  ReportChart,
  ReportRow,
  ReportSafeLine,
} from '@safe-global/views/features/spaces/components/Reports/types'

export type ReportGroupBy = 'month' | BreakdownView | 'network'

/** A network's share of a period, across the Safe accounts on it */
export type ReportNetworkGroupLine = {
  id: string
  network: ChainInfo
  safeAccounts: string
  change: ReportChange
  balance: string
  balanceCopyValue: string
}

const GROUP_BY: Array<GroupByOption<ReportGroupBy>> = [
  { value: 'month', label: 'Month', hint: 'A line per month end, Now first' },
  { value: 'safeAccount', label: 'Safe account', hint: 'A line per Safe account, its networks inside' },
  { value: 'asset', label: 'Asset', hint: 'A line per asset, across Safe accounts and networks' },
  { value: 'network', label: 'Network', hint: 'A line per network, across Safe accounts' },
]

// Every period at once is the table grouped by month
const ALL_MONTHS: GroupByOption<string> = { value: 'all', label: 'All months', hint: 'A line per month end, Now first' }

const SEARCH_SCOPE: Record<ReportGroupBy, string> = {
  month: 'Month',
  safeAccount: 'Safe account name or address',
  asset: 'Asset or protocol',
  network: 'Network',
}
const MONTH_COLUMNS = { first: 'Date', second: 'Currency', isSecondNumber: false, third: 'Change' }
const NETWORK_COLUMNS = { first: 'Network', second: 'Safe accounts', isSecondNumber: false, third: 'Change' }
const NO_MATCHES = 'Nothing matches your search or filters.'
const NAME_CELL = 'max-md:w-full max-md:max-w-0'

export type ReportsByPeriodPageProps = {
  currency: string
  canChangeCurrency: boolean
  total: string
  totalCopyValue: string
  chart: ReportChart
  /** Now and every month end */
  rows: ReportRow[]
  /** The period the Safe account, asset and network lines are of */
  selectedRowId: string
  groupBy: ReportGroupBy
  /** The lines of each grouping, after the search and the filters */
  byMonth: ReportRow[]
  bySafeAccount: ReportSafeLine[]
  byAsset: ReportAssetLine[]
  byNetwork: ReportNetworkGroupLine[]
  isBreakdownLoading?: boolean
  /** A search or a filter is on, so no lines means no matches */
  isFiltered: boolean
  openSafeLineIds: string[]
  query: string
  filters: Omit<SpaceAssetsToolbarProps, 'search'>
  isExporting?: boolean
  hasLockedMonthEnds: boolean
  onChangeCurrency: () => void
  onCopy: (value: string) => void
  onGroupByChange: (groupBy: ReportGroupBy) => void
  /** Changes the period and keeps the grouping */
  onSelectRow: (id: string) => void
  /** A month's row or its point on the chart: shows that month's lines */
  onOpenMonth: (id: string) => void
  onToggleSafeLine: (id: string) => void
  onQueryChange: (query: string) => void
  onExport: (id: string) => void
}

const MonthLines = ({
  rows,
  onOpenMonth,
  onCopy,
}: Pick<ReportsByPeriodPageProps, 'onOpenMonth' | 'onCopy'> & { rows: ReportRow[] }): ReactElement => (
  <ReportBreakdownTable columns={MONTH_COLUMNS} label="By month">
    {rows.map((row) => (
      <TableRow key={row.id} className="group/row cursor-pointer" onClick={() => onOpenMonth(row.id)}>
        <TableCell className={NAME_CELL}>
          <span className="flex min-w-0 items-center gap-3">
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            <button
              type="button"
              aria-label={`${row.label}, by Safe account`}
              className="truncate rounded-sm text-left font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={(event) => {
                event.stopPropagation()
                onOpenMonth(row.id)
              }}
            >
              {row.label}
            </button>
            <span className="shrink-0 text-xs text-muted-foreground max-md:hidden">
              {row.safeAccounts} {row.safeAccounts === '1' ? 'Safe account' : 'Safe accounts'}
            </span>
          </span>
        </TableCell>
        <TableCell className="max-md:hidden">
          <CurrencyCell row={row} />
        </TableCell>
        <TableCell className="text-right max-md:hidden">
          <ChangeValue change={row.change} />
        </TableCell>
        <TableCell className="text-right font-medium tabular-nums">
          <CopyableValue
            value={row.total}
            copyValue={row.totalCopyValue}
            label={`Copy balance, ${row.label}`}
            onCopy={onCopy}
          />
        </TableCell>
      </TableRow>
    ))}
  </ReportBreakdownTable>
)

const NetworkLines = ({
  label,
  lines,
  onCopy,
}: {
  label: string
  lines: ReportNetworkGroupLine[]
  onCopy: (value: string) => void
}): ReactElement => (
  <ReportBreakdownTable columns={NETWORK_COLUMNS} label={`By network, ${label}`}>
    {lines.map((line) => (
      <TableRow key={line.id} className="group/row">
        <TableCell className={NAME_CELL}>
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex shrink-0">
              <ChainLogo chain={line.network} size="md" />
            </span>
            <span className="truncate font-medium text-foreground">{line.network.chainName}</span>
          </span>
        </TableCell>
        <TableCell className="text-muted-foreground max-md:hidden">{line.safeAccounts}</TableCell>
        <TableCell className="text-right max-md:hidden">
          <ChangeValue change={line.change} />
        </TableCell>
        <TableCell className="text-right font-medium tabular-nums">
          <CopyableValue
            value={line.balance}
            copyValue={line.balanceCopyValue}
            label={`Copy balance, ${line.network.chainName}`}
            onCopy={onCopy}
          />
        </TableCell>
      </TableRow>
    ))}
  </ReportBreakdownTable>
)

/** One period's file when the lines are of a period; a choice of period when they are the months. */
const ExportButton = ({
  rows,
  selected,
  isByMonth,
  isExporting,
  onExport,
}: {
  rows: ReportRow[]
  selected: ReportRow
  isByMonth: boolean
  isExporting?: boolean
  onExport: (id: string) => void
}): ReactElement => {
  const content = (
    <>
      {isExporting ? <Spinner /> : <Download />}
      {isExporting ? 'Preparing' : 'Export CSV'}
    </>
  )
  if (!isByMonth) {
    return (
      <Button aria-label={`Export CSV, ${selected.label}`} disabled={isExporting} onClick={() => onExport(selected.id)}>
        {content}
      </Button>
    )
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button disabled={isExporting} />}>
        {content}
        <ChevronDown />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        {rows.map((row) => (
          <DropdownMenuItem key={row.id} onClick={() => onExport(row.id)}>
            {row.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const FilterMenu = ({ safe, network }: Pick<SpaceAssetsToolbarProps, 'safe' | 'network'>): ReactElement => (
  <DropdownMenu>
    <DropdownMenuTrigger render={<Button variant="outline" />}>
      <ListFilter />
      Filter
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start" className="min-w-44">
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>Safe account</DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="min-w-64">
          <SafeOptions {...safe} />
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>Network</DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="min-w-56">
          <NetworkOptions {...network} />
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    </DropdownMenuContent>
  </DropdownMenu>
)

/** One period for lines of a period, or all of them, which is the table grouped by month. */
const PeriodMenu = ({ props, selected }: { props: ReportsByPeriodPageProps; selected: ReportRow }): ReactElement => {
  const isByMonth = props.groupBy === 'month'
  const periods = [
    ALL_MONTHS,
    ...props.rows.map((row) => ({
      value: row.id,
      label: row.label,
      hint: [row.total, row.change.percent].filter(Boolean).join(' · '),
    })),
  ]
  const onChange = (id: string) => {
    if (id === ALL_MONTHS.value) return props.onGroupByChange('month')
    return isByMonth ? props.onOpenMonth(id) : props.onSelectRow(id)
  }
  return (
    <GroupByMenu
      label="Period"
      icon={<CalendarDays />}
      options={periods}
      value={isByMonth ? ALL_MONTHS.value : selected.id}
      onChange={onChange}
    />
  )
}

const lines = (props: ReportsByPeriodPageProps, selected: ReportRow): ReactElement | null => {
  if (props.groupBy === 'month') {
    return <MonthLines rows={props.byMonth} onOpenMonth={props.onOpenMonth} onCopy={props.onCopy} />
  }
  if (props.groupBy === 'network') {
    return <NetworkLines label={selected.label} lines={props.byNetwork} onCopy={props.onCopy} />
  }
  return (
    <ReportBreakdown
      label={selected.label}
      isLoading={props.isBreakdownLoading ?? false}
      bySafeAccount={props.bySafeAccount}
      byAsset={props.byAsset}
      view={props.groupBy}
      openSafeLineIds={props.openSafeLineIds}
      onToggleSafeLine={props.onToggleSafeLine}
      onCopy={props.onCopy}
    />
  )
}

/** Prototype. Reports as one table: Group by picks what a line is, and lines other than months are of one period. */
export const ReportsByPeriodPage = (props: ReportsByPeriodPageProps): ReactElement => {
  const { groupBy, filters } = props
  const isByMonth = groupBy === 'month'
  const selected = props.rows.find((row) => row.id === props.selectedRowId) ?? props.rows[0]
  const lineCount = {
    month: props.byMonth,
    safeAccount: props.bySafeAccount,
    asset: props.byAsset,
    network: props.byNetwork,
  }[groupBy].length
  const isEmpty = lineCount === 0 && !props.isBreakdownLoading

  return (
    <div className="flex flex-col gap-6">
      <ReportsHeader
        currency={props.currency}
        canChangeCurrency={props.canChangeCurrency}
        onChangeCurrency={props.onChangeCurrency}
      />
      <BalanceSummaryCard
        total={props.total}
        totalCopyValue={props.totalCopyValue}
        chart={props.chart}
        onSelectPoint={props.onOpenMonth}
        onCopy={props.onCopy}
      />

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            className="min-w-56 flex-1"
            placeholder={SEARCH_SCOPE[groupBy]}
            aria-label={`Search by ${SEARCH_SCOPE[groupBy]}`}
            value={props.query}
            onChange={(event) => props.onQueryChange(event.target.value)}
            onClear={() => props.onQueryChange('')}
          />
          <GroupByMenu options={GROUP_BY} value={groupBy} onChange={props.onGroupByChange} />
          <PeriodMenu props={props} selected={selected} />
          <FilterMenu safe={filters.safe} network={filters.network} />
          <ExportButton
            rows={props.rows}
            selected={selected}
            isByMonth={isByMonth}
            isExporting={props.isExporting}
            onExport={props.onExport}
          />
        </div>
        <FilterChips
          safes={filters.chips.safes}
          networkNames={filters.chips.networkNames}
          statuses={[]}
          signerNames={[]}
          onRemove={(filter) => {
            if (filter === 'safes' || filter === 'chainIds') filters.onRemove(filter)
          }}
          onClear={filters.onClear}
        />
      </div>

      <div className="flex flex-col gap-4">
        <div className={cn('rounded-xl bg-card pb-2', isEmpty && 'px-4 pt-2')}>
          {isEmpty && props.isFiltered ? (
            <p className="py-2 text-sm text-muted-foreground">{NO_MATCHES}</p>
          ) : (
            lines(props, selected)
          )}
        </div>
        {isByMonth && props.hasLockedMonthEnds && (
          <Typography variant="paragraph-small" color="muted" as="p" className="flex items-center gap-2">
            <Lock className="size-3.5" />
            {PAST_MONTH_ENDS_NOTE}
          </Typography>
        )}
      </div>
    </div>
  )
}
