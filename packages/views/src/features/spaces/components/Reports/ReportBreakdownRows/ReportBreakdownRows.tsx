import { Fragment, type ReactElement } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'

import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { ButtonGroup } from '@safe-global/views/components/ui/button-group'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { TableCell, TableRow } from '@safe-global/views/components/ui/table'
import { Typography } from '@safe-global/views/components/ui/typography'
import { ChainLogo } from '@safe-global/views/features/spaces/components/AddressBookV2/ChainLogos'
import { cn } from '@safe-global/views/utils/cn'

import { ChangeValue } from '../ChangeValue'
import { CopyableValue } from '../CopyValueButton'
import type { BreakdownView, ReportAssetLine, ReportSafeLine } from '../types'

// The panel table insets every cell with transparent borders; a breakdown row fills edge to edge.
const CELL = 'border-0! bg-muted/50'
const LINE_CELL = `${CELL} border-t! border-t-border! py-2.5`
const FIRST = 'pl-13! max-md:pl-3!'
const SKELETON_LINES = ['first', 'second', 'third']

const SafeLineRows = ({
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
  const toggle = isExpandable ? () => onToggle(line.id) : undefined

  return (
    <>
      <TableRow
        data-no-hover
        data-no-divider
        className={cn('group/row', isExpandable && 'group/line cursor-pointer')}
        tabIndex={isExpandable ? 0 : undefined}
        role={isExpandable ? 'button' : undefined}
        aria-expanded={isExpandable ? isOpen : undefined}
        aria-label={isExpandable ? `${line.name}, ${line.networkLabel}` : undefined}
        onClick={(event) => {
          event.stopPropagation()
          toggle?.()
        }}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return
          event.preventDefault()
          toggle?.()
        }}
      >
        <TableCell
          className={cn(LINE_CELL, FIRST, 'whitespace-nowrap group-hover/line:bg-muted', isLast && !isOpen && 'pb-4.5')}
        >
          {isExpandable && (
            <span className="-ml-6 mr-2 inline-flex w-4 align-middle text-muted-foreground max-md:ml-0">
              {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
            </span>
          )}
          <Typography variant="paragraph-small-medium">{line.name}</Typography>
          <Typography variant="paragraph-mini" color="muted" className="ml-1.5 max-md:hidden">
            {line.address}
          </Typography>
          <span className="ml-2.5 inline-flex -space-x-1.5 align-middle">
            {line.networks.map((network) => (
              <ChainLogo key={network.chainId} chain={network} size="sm" />
            ))}
          </span>
          <Typography variant="paragraph-mini" color="muted" className="ml-1.5 max-md:hidden">
            {line.networkLabel}
          </Typography>
        </TableCell>
        <TableCell colSpan={2} className={cn(LINE_CELL, 'group-hover/line:bg-muted max-md:hidden')} />
        <TableCell className={cn(LINE_CELL, 'text-right group-hover/line:bg-muted max-md:hidden')}>
          <ChangeValue change={line.change} />
        </TableCell>
        <TableCell className={cn(LINE_CELL, 'text-right group-hover/line:bg-muted')}>
          {line.isUnavailable ? (
            <Badge variant="warning">Unavailable</Badge>
          ) : (
            <CopyableValue
              value={line.balance}
              copyValue={line.balanceCopyValue}
              label={`Copy balance, ${line.name}`}
              onCopy={onCopy}
            />
          )}
        </TableCell>
        <TableCell className={cn(LINE_CELL, 'group-hover/line:bg-muted')} />
      </TableRow>
      {isOpen &&
        line.networkLines.map((network, index) => {
          const isLastNetwork = index === line.networkLines.length - 1
          const cell = cn(CELL, 'py-1.5', isLastNetwork && 'pb-3', isLastNetwork && isLast && 'pb-4.5')
          return (
            <TableRow key={network.id} data-no-hover data-no-divider className="group/row">
              <TableCell className={cn(cell, FIRST)}>
                <span className="flex items-center gap-2 text-sm">
                  <ChainLogo chain={network.network} size="sm" />
                  {network.network.chainName}
                </span>
              </TableCell>
              <TableCell colSpan={2} className={cn(cell, 'max-md:hidden')} />
              <TableCell className={cn(cell, 'text-right text-sm max-md:hidden')}>
                <ChangeValue change={network.change} />
              </TableCell>
              <TableCell className={cn(cell, 'text-right text-sm')}>
                <CopyableValue
                  value={network.balance}
                  copyValue={network.balanceCopyValue}
                  label={`Copy balance, ${line.name}, ${network.network.chainName}`}
                  onCopy={onCopy}
                />
              </TableCell>
              <TableCell className={cell} />
            </TableRow>
          )
        })}
    </>
  )
}

const AssetLineRow = ({
  line,
  isLast,
  onCopy,
}: {
  line: ReportAssetLine
  isLast: boolean
  onCopy: (value: string) => void
}): ReactElement => {
  const cell = cn(LINE_CELL, isLast && 'pb-4.5')
  return (
    <TableRow data-no-hover data-no-divider className="group/row">
      <TableCell className={cn(cell, FIRST, 'whitespace-nowrap')}>
        <span className="flex items-center gap-1.5">
          <Typography variant="paragraph-small-medium">{line.symbol}</Typography>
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

/** The rows under an open date, in the main table's columns so nothing shifts. */
export const ReportBreakdownRows = ({
  bySafeAccount,
  byAsset,
  isLoading,
  view,
  openSafeLineIds,
  onViewChange,
  onToggleSafeLine,
  onCopy,
}: {
  bySafeAccount: ReportSafeLine[]
  byAsset: ReportAssetLine[]
  isLoading: boolean
  view: BreakdownView
  openSafeLineIds: string[]
  onViewChange: (view: BreakdownView) => void
  onToggleSafeLine: (id: string) => void
  onCopy: (value: string) => void
}): ReactElement => {
  const isByAsset = view === 'asset'
  const headCell = cn(CELL, 'pb-1 text-xs font-medium text-muted-foreground')

  return (
    <>
      <TableRow data-no-hover data-no-divider>
        <TableCell colSpan={6} className={cn(CELL, FIRST, 'pt-3.5 pb-1.5')}>
          <ButtonGroup role="tablist">
            <Button
              role="tab"
              variant={isByAsset ? 'outline' : 'default'}
              aria-selected={!isByAsset}
              onClick={(event) => {
                event.stopPropagation()
                onViewChange('safeAccount')
              }}
            >
              By Safe account
            </Button>
            <Button
              role="tab"
              variant={isByAsset ? 'default' : 'outline'}
              aria-selected={isByAsset}
              onClick={(event) => {
                event.stopPropagation()
                onViewChange('asset')
              }}
            >
              By asset
            </Button>
          </ButtonGroup>
        </TableCell>
      </TableRow>
      <TableRow data-no-hover data-no-divider>
        <TableCell className={cn(headCell, FIRST)}>{isByAsset ? 'Asset' : 'Safe account'}</TableCell>
        <TableCell colSpan={2} className={cn(headCell, 'text-right max-md:hidden')}>
          {isByAsset ? 'Quantity' : ''}
        </TableCell>
        <TableCell className={cn(headCell, 'text-right max-md:hidden')}>
          {isByAsset ? 'Quantity change' : 'Change'}
        </TableCell>
        <TableCell className={cn(headCell, 'text-right')}>Balance</TableCell>
        <TableCell className={headCell} />
      </TableRow>
      {isLoading &&
        SKELETON_LINES.map((id, index) => (
          <TableRow key={id} data-no-hover data-no-divider aria-busy>
            <TableCell className={cn(LINE_CELL, FIRST, index === SKELETON_LINES.length - 1 && 'pb-4.5')}>
              <Skeleton className="h-5 w-48 max-md:w-28" />
            </TableCell>
            <TableCell colSpan={2} className={cn(LINE_CELL, 'max-md:hidden')} />
            <TableCell className={cn(LINE_CELL, 'max-md:hidden')}>
              <Skeleton className="ml-auto h-5 w-32" />
            </TableCell>
            <TableCell className={LINE_CELL}>
              <Skeleton className="ml-auto h-5 w-28" />
            </TableCell>
            <TableCell className={LINE_CELL} />
          </TableRow>
        ))}
      {!isLoading &&
        !isByAsset &&
        bySafeAccount.map((line, index) => (
          <Fragment key={line.id}>
            <SafeLineRows
              line={line}
              isOpen={openSafeLineIds.includes(line.id)}
              isLast={index === bySafeAccount.length - 1}
              onToggle={onToggleSafeLine}
              onCopy={onCopy}
            />
          </Fragment>
        ))}
      {!isLoading &&
        isByAsset &&
        byAsset.map((line, index) => (
          <AssetLineRow key={line.id} line={line} isLast={index === byAsset.length - 1} onCopy={onCopy} />
        ))}
    </>
  )
}
