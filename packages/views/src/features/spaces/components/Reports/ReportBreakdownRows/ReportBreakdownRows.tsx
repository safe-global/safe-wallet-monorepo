import type { ReactElement, ReactNode } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'

import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { ButtonGroup } from '@safe-global/views/components/ui/button-group'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@safe-global/views/components/ui/table'
import ChainLogos from '@safe-global/views/features/spaces/components/AddressBookV2/ChainLogos'
import AssetLogo from '@safe-global/views/features/spaces/components/SpaceAssets/AssetLogo'
import type { ChainInfo } from '@safe-global/views/features/spaces/types'
import { cn } from '@safe-global/views/utils/cn'

import { ChangeValue } from '@safe-global/views/features/spaces/components/Reports/ChangeValue/ChangeValue'
import { BREAKDOWN_VIEWS, EMPTY_BREAKDOWN } from '@safe-global/views/features/spaces/components/Reports/copy'
import {
  COPY_GUTTER,
  CopyableValue,
} from '@safe-global/views/features/spaces/components/Reports/CopyValueButton/CopyableValue'
import { ReportSafeTag } from '@safe-global/views/features/spaces/components/Reports/ReportSafeTag/ReportSafeTag'
import { RowToggle, rowClickProps } from '@safe-global/views/features/spaces/components/Reports/RowToggle'
import type {
  BreakdownView,
  ReportAssetLine,
  ReportNetworkLine,
  ReportSafeLine,
} from '@safe-global/views/features/spaces/components/Reports/types'

const SKELETON_LINES = ['first', 'second', 'third']
const WIDE_ONLY = 'max-md:hidden'
const NUMBER = 'text-right tabular-nums'
// On a narrow screen the balance takes the width it needs and the name truncates in what is left
const NAME_CELL = 'max-md:w-full max-md:max-w-0'

/** The second and third columns of each view; the first names the line and the last is its balance. */
export type BreakdownColumns = { first: string; second: string; isSecondNumber: boolean; third: string }

const COLUMNS: Record<BreakdownView, BreakdownColumns> = {
  safeAccount: { first: 'Safe account', second: 'Network', isSecondNumber: false, third: 'Change' },
  asset: { first: 'Asset', second: 'Quantity', isSecondNumber: true, third: 'Quantity change' },
}

/** Every view shares these widths, so switching between them moves nothing. */
export const ReportBreakdownTable = ({
  columns,
  label,
  children,
}: {
  columns: BreakdownColumns
  label: string
  children: ReactNode
}): ReactElement => {
  return (
    <Table variant="panel" aria-label={label} className="table-fixed max-md:table-auto">
      <colgroup>
        <col />
        <col className="w-44 max-md:w-auto" />
        <col className="w-60 max-md:w-auto" />
        <col className="w-52 max-md:w-auto" />
      </colgroup>
      <TableHeader>
        <TableRow>
          <TableHead scope="col" className={NAME_CELL}>
            {columns.first}
          </TableHead>
          <TableHead scope="col" className={cn(WIDE_ONLY, columns.isSecondNumber && 'text-right')}>
            {columns.second}
          </TableHead>
          <TableHead scope="col" className={cn(WIDE_ONLY, 'text-right')}>
            {columns.third}
          </TableHead>
          <TableHead scope="col" className="text-right">
            <span className={COPY_GUTTER}>Balance</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  )
}

const Networks = ({ chains, label }: { chains: ChainInfo[]; label: string }): ReactElement => (
  <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
    <ChainLogos chains={chains} size="sm" />
    <span className="truncate">{label}</span>
  </span>
)

/** The Safe tag once the whole address is known; until then the name and the short address. */
const SafeIdentity = ({
  line,
  chain,
  href,
  onCopy,
}: {
  line: ReportSafeLine
  chain?: ChainInfo
  href?: string
  onCopy: (value: string) => void
}): ReactElement =>
  line.fullAddress ? (
    <ReportSafeTag name={line.name} address={line.fullAddress} chain={chain} href={href} onCopy={onCopy} />
  ) : (
    <span className="flex min-w-0 items-baseline gap-1.5">
      <span className="truncate font-medium text-foreground">{line.name}</span>
      <span className={cn(WIDE_ONLY, 'shrink-0 text-xs text-muted-foreground')}>{line.address}</span>
    </span>
  )

const SafeLineBalance = ({ line, onCopy }: { line: ReportSafeLine; onCopy: (value: string) => void }) => {
  if (line.isUnavailable)
    return (
      <span className={COPY_GUTTER}>
        <Badge variant="warning">Unavailable</Badge>
      </span>
    )
  return (
    <span className="flex items-center justify-end gap-2">
      {line.isPartial && <Badge variant="warning">Partial</Badge>}
      <CopyableValue
        value={line.balance}
        copyValue={line.balanceCopyValue}
        label={`Copy balance, ${line.name}`}
        onCopy={onCopy}
      />
    </span>
  )
}

/** Opens a Safe account's networks; a spacer of the same width when it is on one network. */
const NetworksToggle = ({
  line,
  isOpen,
  onToggle,
}: {
  line: ReportSafeLine
  isOpen: boolean
  onToggle: (id: string) => void
}): ReactElement => {
  if (line.networkLines.length === 0) return <span className="w-4 shrink-0" />
  return (
    <RowToggle isOpen={isOpen} onToggle={() => onToggle(line.id)} className="shrink-0 text-muted-foreground">
      {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
      <span className="sr-only">{`Networks, ${line.name}`}</span>
    </RowToggle>
  )
}

const SafeLineRow = ({
  line,
  isOpen,
  onToggle,
  onCopy,
}: {
  line: ReportSafeLine
  isOpen: boolean
  onToggle: (id: string) => void
  onCopy: (value: string) => void
}): ReactElement => {
  const isExpandable = line.networkLines.length > 0
  const [onlyNetwork] = line.networks.length === 1 ? line.networks : []
  return (
    <TableRow
      // `group/transaction` is the row the Safe tag takes its colour from
      className={cn('group/row group/transaction', isExpandable && 'cursor-pointer')}
      data-no-divider={isOpen || undefined}
      {...(isExpandable ? rowClickProps(() => onToggle(line.id)) : {})}
    >
      <TableCell className={NAME_CELL}>
        <span className="flex min-w-0 items-center gap-2">
          <NetworksToggle line={line} isOpen={isOpen} onToggle={onToggle} />
          <SafeIdentity line={line} chain={onlyNetwork} href={line.safeHref} onCopy={onCopy} />
          {!onlyNetwork && (
            <span className="flex shrink-0 md:hidden">
              <ChainLogos chains={line.networks} size="sm" />
            </span>
          )}
          {line.isRemoved && <Badge variant="subtle">Removed</Badge>}
        </span>
      </TableCell>
      <TableCell className={WIDE_ONLY}>
        <Networks chains={line.networks} label={line.networkLabel} />
      </TableCell>
      <TableCell className={cn(WIDE_ONLY, 'text-right')}>
        <ChangeValue change={line.change} />
      </TableCell>
      <TableCell className={cn(NUMBER, 'font-medium')}>
        <SafeLineBalance line={line} onCopy={onCopy} />
      </TableCell>
    </TableRow>
  )
}

const NetworkLineRow = ({
  safeLine,
  line,
  isLast,
  onCopy,
}: {
  safeLine: ReportSafeLine
  line: ReportNetworkLine
  isLast: boolean
  onCopy: (value: string) => void
}): ReactElement => (
  <TableRow className="group/row group/transaction" data-no-divider={!isLast || undefined}>
    <TableCell className={NAME_CELL}>
      <span className="flex min-w-0 items-center pl-6">
        <SafeIdentity line={safeLine} chain={line.network} href={line.safeHref} onCopy={onCopy} />
      </span>
    </TableCell>
    <TableCell className={WIDE_ONLY}>
      <Networks chains={[line.network]} label={line.network.chainName} />
    </TableCell>
    <TableCell className={cn(WIDE_ONLY, 'text-right')}>
      <ChangeValue change={line.change} />
    </TableCell>
    <TableCell className={NUMBER}>
      <CopyableValue
        value={line.balance}
        copyValue={line.balanceCopyValue}
        label={`Copy balance, ${safeLine.name}, ${line.network.chainName}`}
        onCopy={onCopy}
      />
    </TableCell>
  </TableRow>
)

const SafeLineRows = (props: {
  line: ReportSafeLine
  isOpen: boolean
  onToggle: (id: string) => void
  onCopy: (value: string) => void
}): ReactElement => (
  <>
    <SafeLineRow {...props} />
    {props.isOpen &&
      props.line.networkLines.map((network, index) => (
        <NetworkLineRow
          key={network.id}
          safeLine={props.line}
          line={network}
          isLast={index === props.line.networkLines.length - 1}
          onCopy={props.onCopy}
        />
      ))}
  </>
)

const AssetLineRow = ({ line, onCopy }: { line: ReportAssetLine; onCopy: (value: string) => void }): ReactElement => (
  <TableRow className="group/row">
    <TableCell className={NAME_CELL}>
      <span className="flex min-w-0 items-center gap-3">
        <span className="flex shrink-0">
          <AssetLogo src={line.logoUri} label={line.symbol} />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-foreground">{line.symbol}</span>
          <span className="truncate text-xs text-muted-foreground">
            {[line.kind, line.network].filter(Boolean).join(' · ')}
          </span>
        </span>
      </span>
    </TableCell>
    <TableCell className={cn(WIDE_ONLY, NUMBER, 'text-muted-foreground')}>
      <span className="block truncate">{line.quantity}</span>
    </TableCell>
    <TableCell className={cn(WIDE_ONLY, 'text-right')}>
      <ChangeValue change={line.quantityChange} />
    </TableCell>
    <TableCell className={cn(NUMBER, 'font-medium')}>
      <CopyableValue
        value={line.balance}
        copyValue={line.balanceCopyValue}
        label={`Copy balance, ${line.symbol}`}
        onCopy={onCopy}
      />
    </TableCell>
  </TableRow>
)

const ViewTab = ({
  view,
  current,
  onChange,
}: {
  view: BreakdownView
  current: BreakdownView
  onChange: (view: BreakdownView) => void
}): ReactElement => (
  <Button
    variant={view === current ? 'default' : 'outline'}
    aria-pressed={view === current}
    onClick={() => onChange(view)}
  >
    {BREAKDOWN_VIEWS[view]}
  </Button>
)

const BreakdownSkeleton = (): ReactElement => (
  <>
    {SKELETON_LINES.map((id) => (
      <TableRow key={id} data-no-hover aria-busy>
        <TableCell className={NAME_CELL}>
          <Skeleton className="h-5 w-48 max-md:w-28" />
        </TableCell>
        <TableCell className={WIDE_ONLY}>
          <Skeleton className="h-5 w-24" />
        </TableCell>
        <TableCell className={WIDE_ONLY}>
          <Skeleton className="ml-auto h-5 w-32" />
        </TableCell>
        <TableCell>
          <Skeleton className={cn(COPY_GUTTER, 'ml-auto h-5 w-28')} />
        </TableCell>
      </TableRow>
    ))}
  </>
)

export type BreakdownLinesProps = {
  bySafeAccount: ReportSafeLine[]
  byAsset: ReportAssetLine[]
  view: BreakdownView
  openSafeLineIds: string[]
  onToggleSafeLine: (id: string) => void
  onCopy: (value: string) => void
}

const BreakdownLines = (props: BreakdownLinesProps): ReactElement => {
  const { bySafeAccount, byAsset, onCopy } = props
  if (props.view === 'asset') {
    return (
      <>
        {byAsset.map((line) => (
          <AssetLineRow key={line.id} line={line} onCopy={onCopy} />
        ))}
      </>
    )
  }
  return (
    <>
      {bySafeAccount.map((line) => (
        <SafeLineRows
          key={line.id}
          line={line}
          isOpen={props.openSafeLineIds.includes(line.id)}
          onToggle={props.onToggleSafeLine}
          onCopy={onCopy}
        />
      ))}
    </>
  )
}

/** The lines of one view as a table, or what to say when there are none. */
export const ReportBreakdown = ({
  label,
  isLoading,
  isFailed = false,
  ...lines
}: BreakdownLinesProps & {
  /** The period's label, naming the table for screen readers */
  label: string
  isLoading: boolean
  isFailed?: boolean
}): ReactElement | null => {
  // The page says why it failed; the empty state would claim the report has no lines
  if (isFailed) return null
  const isEmpty = (lines.view === 'asset' ? lines.byAsset : lines.bySafeAccount).length === 0
  if (isEmpty && !isLoading) {
    return <p className="px-1 py-2 text-sm text-muted-foreground">{EMPTY_BREAKDOWN[lines.view]}</p>
  }
  return (
    <ReportBreakdownTable columns={COLUMNS[lines.view]} label={`${BREAKDOWN_VIEWS[lines.view]}, ${label}`}>
      {isLoading ? <BreakdownSkeleton /> : <BreakdownLines {...lines} />}
    </ReportBreakdownTable>
  )
}

/** The breakdown under an open date: a table of its own across the full width, with a column set per view. */
export const ReportBreakdownRows = ({
  label,
  isLoading,
  isFailed = false,
  onViewChange,
  ...lines
}: BreakdownLinesProps & {
  /** The open row's label, naming the table for screen readers */
  label: string
  isLoading: boolean
  isFailed?: boolean
  onViewChange: (view: BreakdownView) => void
}): ReactElement => (
  <TableRow data-no-hover>
    <TableCell colSpan={6} className="pt-0 whitespace-normal">
      {/* Wide: starts under the row's label. Narrow: keeps to the visible width while the table scrolls sideways. */}
      <div className="flex flex-col gap-3 pb-2 max-md:sticky max-md:left-5 max-md:w-[calc(100cqw-2.5rem)] md:ml-7">
        <ButtonGroup aria-label="Breakdown">
          <ViewTab view="safeAccount" current={lines.view} onChange={onViewChange} />
          <ViewTab view="asset" current={lines.view} onChange={onViewChange} />
        </ButtonGroup>
        <ReportBreakdown label={label} isLoading={isLoading} isFailed={isFailed} {...lines} />
      </div>
    </TableCell>
  </TableRow>
)
