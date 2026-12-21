import { Fragment, type MouseEvent } from 'react'
import { ArrowRight, ArrowUpRight, Info, Trash2 } from 'lucide-react'
import type { SafeApp } from '@safe-global/store/gateway/AUTO_GENERATED/safe-apps'
import { Button } from '@safe-global/views/components/ui/button'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@safe-global/views/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { cn } from '@safe-global/views/utils/cn'
import BatchIcon from '@/public/images/apps/batch-icon.svg'
import { isOptimizedForBatchTransactions } from '@/components/safe-apps/utils'
import { GroupBand, TableCard } from '../../components/GroupedTable'
import type { AppGroup, AppRow } from '../catalogue'
import { APPS_V1_COPY } from '../copy'
import { AppBadge, AppIcon, NetworkLogos, PinButton } from './AppParts'

const COPY = APPS_V1_COPY
const WIDE_CELL = 'hidden md:table-cell'
// Phones hide the middle cells, so the Open cell moves into the second column
const COLUMN_WIDTHS = ['', 'w-24 md:w-[28%]', 'w-0 md:w-28', 'w-0 md:w-24', 'w-0 md:w-48']
const users = new Intl.NumberFormat('en-US')

const ColumnHeaders = () => (
  <TableHeader>
    <TableRow data-no-hover>
      <TableHead className="text-xs text-muted-foreground">{COPY.columns.app}</TableHead>
      <TableHead className={`${WIDE_CELL} text-xs text-muted-foreground`}>{COPY.columns.does}</TableHead>
      <TableHead className={`${WIDE_CELL} text-xs text-muted-foreground`}>{COPY.columns.networks}</TableHead>
      <TableHead className={`${WIDE_CELL} text-xs text-muted-foreground`}>
        <Tooltip delay={150}>
          <TooltipTrigger render={<span className="inline-flex items-center gap-1" />}>
            {COPY.columns.users}
            <Info className="size-3.5" aria-hidden />
          </TooltipTrigger>
          <TooltipContent>{COPY.usersHint}</TooltipContent>
        </Tooltip>
      </TableHead>
      <TableHead>
        <span className="sr-only">Action</span>
      </TableHead>
    </TableRow>
  </TableHeader>
)

const RowActions = ({
  row,
  pinned,
  onOpen,
  onTogglePin,
  onRemove,
}: {
  row: AppRow
  pinned: boolean
  onOpen: (row: AppRow) => void
  onTogglePin?: () => void
  onRemove?: () => void
}) => (
  <div className="flex items-center justify-end gap-1">
    {onTogglePin && <PinButton row={row} pinned={pinned} onToggle={onTogglePin} />}
    {onRemove && (
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Remove ${row.name}`}
        onClick={(event: MouseEvent) => {
          event.stopPropagation()
          onRemove()
        }}
        data-testid={`remove-${row.id}`}
      >
        <Trash2 />
      </Button>
    )}
    <Button
      variant="outline"
      size="xs"
      onClick={(event: MouseEvent) => {
        event.stopPropagation()
        onOpen(row)
      }}
      data-testid={`open-${row.id}`}
    >
      {row.app ? (
        <>
          <span className="max-md:sr-only">{COPY.openApp}</span>
          <ArrowUpRight />
        </>
      ) : (
        row.builtIn && (
          <>
            <span className="max-md:sr-only">{COPY.builtIn.cta[row.builtIn]}</span>
            <ArrowRight className="md:hidden" />
          </>
        )
      )}
    </Button>
  </div>
)

const AppRowView = ({
  row,
  pinned,
  onSelect,
  onOpen,
  onTogglePin,
  onRemove,
  chainName,
}: {
  row: AppRow
  pinned: boolean
  onSelect: (row: AppRow) => void
  onOpen: (row: AppRow) => void
  onTogglePin?: () => void
  onRemove?: () => void
  chainName: (chainId: string) => string
}) => (
  <TableRow className="group/row cursor-pointer" onClick={() => onSelect(row)} data-testid={`app-row-${row.id}`}>
    <TableCell>
      <div className="flex min-w-0 items-center gap-3">
        <AppIcon row={row} />
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-3">
            <span className={cn('truncate font-medium text-foreground', row.builtIn && 'shrink-0')}>{row.name}</span>
            <span className="flex max-md:hidden">
              <AppBadge row={row} />
            </span>
            {row.app && isOptimizedForBatchTransactions(row.app) && (
              <Tooltip delay={150}>
                <TooltipTrigger render={<span className="flex shrink-0" />}>
                  <BatchIcon />
                </TooltipTrigger>
                <TooltipContent>Batch transactions</TooltipContent>
              </Tooltip>
            )}
          </div>
          <p className="truncate text-xs text-muted-foreground md:hidden">{row.does}</p>
        </div>
      </div>
    </TableCell>
    <TableCell className={`${WIDE_CELL} truncate text-muted-foreground`}>{row.does}</TableCell>
    <TableCell className={WIDE_CELL}>
      <NetworkLogos chainIds={row.chainIds} chainName={chainName} />
    </TableCell>
    <TableCell className={`${WIDE_CELL} tabular-nums`}>
      {row.users ? users.format(row.users) : <span className="text-muted-foreground">—</span>}
    </TableCell>
    <TableCell>
      <RowActions row={row} pinned={pinned} onOpen={onOpen} onTogglePin={onTogglePin} onRemove={onRemove} />
    </TableCell>
  </TableRow>
)

export const AppsTable = ({
  groups,
  isPinned,
  onSelect,
  onOpen,
  onTogglePin,
  onRemoveCustom,
  chainName,
}: {
  groups: AppGroup[]
  isPinned: (row: AppRow) => boolean
  onSelect: (row: AppRow) => void
  onOpen: (row: AppRow) => void
  onTogglePin: (row: AppRow) => void
  onRemoveCustom?: (app: SafeApp) => void
  chainName: (chainId: string) => string
}) => (
  <TableCard label={COPY.tableLabel} widths={COLUMN_WIDTHS} className="md:min-w-[920px]">
    <ColumnHeaders />
    <TableBody data-testid="apps-table">
      {groups.length === 0 && (
        <TableRow data-no-hover>
          <TableCell colSpan={COLUMN_WIDTHS.length} className="py-6 text-center text-muted-foreground">
            {COPY.noMatches}
          </TableCell>
        </TableRow>
      )}
      {groups.map((group) => (
        <Fragment key={group.key}>
          <GroupBand title={group.title} count={group.rows.length} columnCount={COLUMN_WIDTHS.length} />
          {group.rows.map((row) => (
            <AppRowView
              key={row.id}
              row={row}
              pinned={isPinned(row)}
              onSelect={onSelect}
              onOpen={onOpen}
              onTogglePin={row.app && !row.custom ? () => onTogglePin(row) : undefined}
              onRemove={row.custom && row.app && onRemoveCustom ? () => row.app && onRemoveCustom(row.app) : undefined}
              chainName={chainName}
            />
          ))}
        </Fragment>
      ))}
    </TableBody>
  </TableCard>
)
