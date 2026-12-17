import type { ReactElement } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'

import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { ButtonGroup } from '@safe-global/views/components/ui/button-group'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { TableCell, TableRow } from '@safe-global/views/components/ui/table'
import { Typography } from '@safe-global/views/components/ui/typography'
import { ChainLogo } from '@safe-global/views/features/spaces/components/AddressBookV2/ChainLogos'
import { cn } from '@safe-global/views/utils/cn'

import { ChangeValue } from '@safe-global/views/features/spaces/components/Reports/ChangeValue/ChangeValue'
import { EMPTY_BREAKDOWN } from '@safe-global/views/features/spaces/components/Reports/copy'
import { CopyableValue } from '@safe-global/views/features/spaces/components/Reports/CopyValueButton/CopyableValue'
import { RowToggle, rowClickProps } from '@safe-global/views/features/spaces/components/Reports/RowToggle'
import type {
  BreakdownView,
  ReportAssetLine,
  ReportNetworkLine,
  ReportSafeLine,
} from '@safe-global/views/features/spaces/components/Reports/types'

const CELL = 'bg-muted/50 py-2.5'
const LAST_LINE = 'pb-4.5'
const SKELETON_LINES = ['first', 'second', 'third']

const SafeLineBalance = ({ line, onCopy }: { line: ReportSafeLine; onCopy: (value: string) => void }) => {
  if (line.isUnavailable) {
    return (
      <Badge variant="warning" className="mr-9">
        Unavailable
      </Badge>
    )
  }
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

const SafeLineLabel = ({ line, isOpen }: { line: ReportSafeLine; isOpen: boolean }): ReactElement => (
  <>
    {line.networkLines.length > 0 && (
      <span className="-ml-6 mr-2 inline-flex w-4 align-middle text-muted-foreground max-md:ml-0">
        {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
      </span>
    )}
    <Typography variant="paragraph-small-medium">{line.name}</Typography>
    <Typography variant="paragraph-mini" color="muted" className="ml-1.5 max-md:hidden">
      {line.address}
    </Typography>
  </>
)

const SafeLineName = ({
  line,
  isOpen,
  onToggle,
}: {
  line: ReportSafeLine
  isOpen: boolean
  onToggle: (id: string) => void
}): ReactElement => (
  <>
    {line.networkLines.length > 0 ? (
      <RowToggle isOpen={isOpen} onToggle={() => onToggle(line.id)}>
        <SafeLineLabel line={line} isOpen={isOpen} />
      </RowToggle>
    ) : (
      <SafeLineLabel line={line} isOpen={isOpen} />
    )}
    {line.isRemoved && (
      <Badge variant="subtle" className="ml-1.5">
        Removed
      </Badge>
    )}
    <span className="ml-2.5 inline-flex -space-x-1.5 align-middle">
      {line.networks.map((network) => (
        <ChainLogo key={network.chainId} chain={network} size="sm" />
      ))}
    </span>
    <Typography variant="paragraph-mini" color="muted" className="ml-1.5 max-md:hidden">
      {line.networkLabel}
    </Typography>
  </>
)

const SafeLineRow = ({
  line,
  isOpen,
  isLast,
  onToggle,
  onCopy,
}: {
  line: ReportSafeLine
  isOpen: boolean
  isLast: boolean
  onToggle: (id: string) => void
  onCopy: (value: string) => void
}): ReactElement => {
  const isExpandable = line.networkLines.length > 0
  const cell = cn(CELL, isExpandable && 'group-hover/line:bg-muted')
  return (
    <TableRow
      data-no-hover
      data-no-divider
      data-flush="line"
      className={cn('group/row', isExpandable && 'group/line cursor-pointer')}
      {...(isExpandable ? rowClickProps(() => onToggle(line.id)) : {})}
    >
      <TableCell className={cn(cell, 'whitespace-nowrap', isLast && !isOpen && LAST_LINE)}>
        <SafeLineName line={line} isOpen={isOpen} onToggle={onToggle} />
      </TableCell>
      <TableCell colSpan={2} className={cn(cell, 'max-md:hidden')} />
      <TableCell className={cn(cell, 'text-right max-md:hidden')}>
        <ChangeValue change={line.change} />
      </TableCell>
      <TableCell className={cn(cell, 'text-right')}>
        <SafeLineBalance line={line} onCopy={onCopy} />
      </TableCell>
      <TableCell className={cell} />
    </TableRow>
  )
}

const NetworkLineRow = ({
  safeName,
  line,
  isLastNetwork,
  isLastSafe,
  onCopy,
}: {
  safeName: string
  line: ReportNetworkLine
  isLastNetwork: boolean
  isLastSafe: boolean
  onCopy: (value: string) => void
}): ReactElement => {
  const cell = cn('bg-muted/50 py-1.5', isLastNetwork && 'pb-3', isLastNetwork && isLastSafe && LAST_LINE)
  return (
    <TableRow data-no-hover data-no-divider data-flush className="group/row">
      <TableCell className={cell}>
        <span className="flex items-center gap-2 text-sm">
          <ChainLogo chain={line.network} size="sm" />
          {line.network.chainName}
        </span>
      </TableCell>
      <TableCell colSpan={2} className={cn(cell, 'max-md:hidden')} />
      <TableCell className={cn(cell, 'text-right text-sm max-md:hidden')}>
        <ChangeValue change={line.change} />
      </TableCell>
      <TableCell className={cn(cell, 'text-right text-sm')}>
        <CopyableValue
          value={line.balance}
          copyValue={line.balanceCopyValue}
          label={`Copy balance, ${safeName}, ${line.network.chainName}`}
          onCopy={onCopy}
        />
      </TableCell>
      <TableCell className={cell} />
    </TableRow>
  )
}

const SafeLineRows = (props: {
  line: ReportSafeLine
  isOpen: boolean
  isLast: boolean
  onToggle: (id: string) => void
  onCopy: (value: string) => void
}): ReactElement => (
  <>
    <SafeLineRow {...props} />
    {props.isOpen &&
      props.line.networkLines.map((network, index) => (
        <NetworkLineRow
          key={network.id}
          safeName={props.line.name}
          line={network}
          isLastNetwork={index === props.line.networkLines.length - 1}
          isLastSafe={props.isLast}
          onCopy={props.onCopy}
        />
      ))}
  </>
)

const AssetLineRow = ({
  line,
  isLast,
  onCopy,
}: {
  line: ReportAssetLine
  isLast: boolean
  onCopy: (value: string) => void
}): ReactElement => {
  const cell = cn(CELL, isLast && LAST_LINE)
  return (
    <TableRow data-no-hover data-no-divider data-flush="line" className="group/row">
      <TableCell className={cn(cell, 'whitespace-nowrap')}>
        <span className="flex items-center gap-1.5">
          <Typography variant="paragraph-small-medium">{line.symbol}</Typography>
          {line.network && (
            <Typography variant="paragraph-mini" color="muted">
              {line.network}
            </Typography>
          )}
          <Badge variant="subtle">{line.kind}</Badge>
        </span>
      </TableCell>
      <TableCell colSpan={2} className={cn(cell, 'text-right tabular-nums max-md:hidden')}>
        {line.quantity}
      </TableCell>
      <TableCell className={cn(cell, 'text-right max-md:hidden')}>
        <ChangeValue change={line.quantityChange} />
      </TableCell>
      <TableCell className={cn(cell, 'text-right')}>
        <CopyableValue
          value={line.balance}
          copyValue={line.balanceCopyValue}
          label={`Copy balance, ${line.symbol}`}
          onCopy={onCopy}
        />
      </TableCell>
      <TableCell className={cell} />
    </TableRow>
  )
}

const ViewTab = ({
  view,
  current,
  onChange,
  children,
}: {
  view: BreakdownView
  current: BreakdownView
  onChange: (view: BreakdownView) => void
  children: string
}): ReactElement => (
  <Button
    variant={view === current ? 'default' : 'outline'}
    aria-pressed={view === current}
    onClick={(event) => {
      event.stopPropagation()
      onChange(view)
    }}
  >
    {children}
  </Button>
)

const HEAD_CELL = 'bg-muted/50 pb-1 text-xs font-medium text-muted-foreground'

const BreakdownHeader = ({
  view,
  onViewChange,
}: {
  view: BreakdownView
  onViewChange: (view: BreakdownView) => void
}): ReactElement => {
  const isByAsset = view === 'asset'
  return (
    <>
      <TableRow data-no-hover data-no-divider data-flush>
        <TableCell colSpan={6} className="bg-muted/50 pt-3.5 pb-1.5">
          <ButtonGroup aria-label="Breakdown">
            <ViewTab view="safeAccount" current={view} onChange={onViewChange}>
              By Safe account
            </ViewTab>
            <ViewTab view="asset" current={view} onChange={onViewChange}>
              By asset
            </ViewTab>
          </ButtonGroup>
        </TableCell>
      </TableRow>
      <TableRow data-no-hover data-no-divider data-flush>
        <TableCell className={HEAD_CELL}>{isByAsset ? 'Asset' : 'Safe account'}</TableCell>
        <TableCell colSpan={2} className={cn(HEAD_CELL, 'text-right max-md:hidden')}>
          {isByAsset ? 'Quantity' : ''}
        </TableCell>
        <TableCell className={cn(HEAD_CELL, 'text-right max-md:hidden')}>
          {isByAsset ? 'Quantity change' : 'Change'}
        </TableCell>
        <TableCell className={cn(HEAD_CELL, 'pr-11 text-right')}>Balance</TableCell>
        <TableCell className={HEAD_CELL} />
      </TableRow>
    </>
  )
}

const BreakdownSkeleton = (): ReactElement => (
  <>
    {SKELETON_LINES.map((id, index) => (
      <TableRow key={id} data-no-hover data-no-divider data-flush="line" aria-busy>
        <TableCell className={cn(CELL, index === SKELETON_LINES.length - 1 && LAST_LINE)}>
          <Skeleton className="h-5 w-48 max-md:w-28" />
        </TableCell>
        <TableCell colSpan={2} className={cn(CELL, 'max-md:hidden')} />
        <TableCell className={cn(CELL, 'max-md:hidden')}>
          <Skeleton className="ml-auto h-5 w-32" />
        </TableCell>
        <TableCell className={CELL}>
          <Skeleton className="mr-9 ml-auto h-5 w-28" />
        </TableCell>
        <TableCell className={CELL} />
      </TableRow>
    ))}
  </>
)

type BreakdownLinesProps = {
  bySafeAccount: ReportSafeLine[]
  byAsset: ReportAssetLine[]
  view: BreakdownView
  openSafeLineIds: string[]
  onToggleSafeLine: (id: string) => void
  onCopy: (value: string) => void
}

const EmptyBreakdown = ({ view }: { view: BreakdownView }): ReactElement => (
  <TableRow data-no-hover data-no-divider data-flush="line">
    <TableCell colSpan={6} className={cn(CELL, LAST_LINE)}>
      <Typography variant="paragraph-small" color="muted">
        {EMPTY_BREAKDOWN[view]}
      </Typography>
    </TableCell>
  </TableRow>
)

const BreakdownLines = (props: BreakdownLinesProps): ReactElement => {
  const { bySafeAccount, byAsset, onCopy } = props
  if ((props.view === 'asset' ? byAsset : bySafeAccount).length === 0) {
    return <EmptyBreakdown view={props.view} />
  }
  if (props.view === 'asset') {
    return (
      <>
        {byAsset.map((line, index) => (
          <AssetLineRow key={line.id} line={line} isLast={index === byAsset.length - 1} onCopy={onCopy} />
        ))}
      </>
    )
  }
  return (
    <>
      {bySafeAccount.map((line, index) => (
        <SafeLineRows
          key={line.id}
          line={line}
          isOpen={props.openSafeLineIds.includes(line.id)}
          isLast={index === bySafeAccount.length - 1}
          onToggle={props.onToggleSafeLine}
          onCopy={onCopy}
        />
      ))}
    </>
  )
}

const breakdownBody = (isLoading: boolean, isFailed: boolean, lines: BreakdownLinesProps): ReactElement | null => {
  if (isLoading) {
    return <BreakdownSkeleton />
  }
  // The page says why it failed; the empty state would claim the report has no lines
  if (isFailed) {
    return null
  }
  return <BreakdownLines {...lines} />
}

/** The rows under an open date, in the main table's columns so nothing shifts. */
export const ReportBreakdownRows = ({
  isLoading,
  isFailed = false,
  onViewChange,
  ...lines
}: BreakdownLinesProps & {
  isLoading: boolean
  isFailed?: boolean
  onViewChange: (view: BreakdownView) => void
}): ReactElement => (
  <>
    <BreakdownHeader view={lines.view} onViewChange={onViewChange} />
    {breakdownBody(isLoading, isFailed, lines)}
  </>
)
