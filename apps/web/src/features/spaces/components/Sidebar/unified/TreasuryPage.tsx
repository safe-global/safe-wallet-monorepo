import { Fragment, useState, type MouseEvent, type ReactElement } from 'react'
import Link from 'next/link'
import { Clock, Eye, EyeOff, ListFilter, Orbit, Plus, Repeat2, Search } from 'lucide-react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@safe-global/views/components/ui/hover-card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@safe-global/views/components/ui/dropdown-menu'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@safe-global/views/components/ui/input-group'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@safe-global/views/components/ui/table'
import { cn } from '@safe-global/views/utils/cn'
import { formatSafeCount } from './fixtures'
import { MoneyPageHeader } from './PageTabs'
import { formatApy, useSafeHoldings, useWorkspaceHoldings } from './holdings'
import { PAGE_MAIN_CLASS, Panel } from './HomePages'
import { ApyValue } from './defi/components/ApyCell'
import { DEFI_V1_COPY, formatCompactUsd, formatUsd, setBalancesHidden } from './defi/copy'
import type { AssetType } from './defi/types'
import { Stat } from './StatCard'
import { PlanNote } from './FreePages'
import { getShellLink, isFreeView, SHELL_PAGES, type ShellPageKey } from './shellPages'
import { ChainLogos } from './ChainLogos'
import { buildShelf, chainIdsOf, type Position, type ShelfRow } from './treasuryShelf'
import { useTreasuryOverlays } from './TreasuryOverlays'
import { ClassBadge, OpportunityMark } from './defi/components/TreasuryTables'
import shellCss from '../styles.module.css'
import type { Shell } from './useShell'

const linkTo = (shell: Shell, key: ShellPageKey, safe?: string) => {
  const link = getShellLink(key, { ...shell.context, safe: safe ?? shell.context.safe })
  return link.kind === 'pickSafe' ? undefined : link.href
}

type Href = ReturnType<typeof linkTo>

const percent = (value: number, total: number) => (total > 0 ? `${Math.round((value / total) * 100)}%` : '–')

type Slice = { label: string; value: number }
type Part = Slice & {
  className: string
  format: (value: number) => string
  breakdown: (Slice & { className: string })[]
}

const MIN_SEGMENT = 1.5
const TOP_COUNT = 3

const shade = (slices: Slice[], shades: string[]) =>
  [...slices]
    .filter((slice) => slice.value > 0)
    .sort((a, b) => b.value - a.value)
    .map((slice, index) => ({ ...slice, className: shades[Math.min(index, shades.length - 1)] }))

const sumByLabel = (slices: Slice[]): Slice[] =>
  Object.entries(
    slices.reduce<Record<string, number>>(
      (sums, { label, value }) => ({ ...sums, [label]: (sums[label] ?? 0) + value }),
      {},
    ),
  ).map(([label, value]) => ({ label, value }))

const Breakdown = ({ part }: { part: Part }) => (
  <div className="flex min-w-44 flex-col gap-1.5">
    <span className="flex items-center justify-between gap-4">
      <span className="flex items-center gap-1.5 font-medium">
        <span aria-hidden className={cn('size-2 rounded-full', part.className)} />
        {part.label}
      </span>
      <span className="tabular-nums">{part.format(part.value)}</span>
    </span>
    {part.breakdown.length > 0 && (
      <ul className="flex flex-col gap-0.5 border-t border-border pt-1.5 tabular-nums">
        {part.breakdown.slice(0, TOP_COUNT).map((item) => (
          <li key={item.label} className="flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2 shrink-0 rounded-full', item.className)} />
            <span className="truncate text-muted-foreground">{item.label}</span>
            <span className="ml-auto pl-4">{part.format(item.value)}</span>
          </li>
        ))}
      </ul>
    )}
  </div>
)

/** Hovering a segment shows what it's made of. Tiny segments keep a minimum width so they stay hoverable. */
const StackedBar = ({ parts }: { parts: Part[] }) => {
  const [active, setActive] = useState<number | null>(null)
  const shown = parts.filter((part) => part.value > 0)
  const total = shown.reduce((sum, part) => sum + part.value, 0)
  const grow = shown.map((part) => Math.max((part.value / total) * 100, MIN_SEGMENT))
  const growTotal = grow.reduce((sum, value) => sum + value, 0)
  const centerOf = (index: number) =>
    ((grow.slice(0, index).reduce((sum, value) => sum + value, 0) + grow[index] / 2) / growTotal) * 100
  const current = active === null ? undefined : shown[active]

  return (
    <div className="relative h-full" onMouseLeave={() => setActive(null)}>
      <div
        role="img"
        aria-label={shown.map((part) => `${part.label} ${part.format(part.value)}`).join(', ')}
        className="flex h-full w-full gap-0.5 overflow-hidden rounded-full"
      >
        {shown.length === 0 && <span className="flex-1 bg-muted" />}
        {shown.map((part, index) => (
          <span
            key={part.label}
            tabIndex={0}
            aria-label={`${part.label} ${part.format(part.value)}`}
            style={{ flexGrow: grow[index] }}
            className={cn(
              'basis-0 cursor-default outline-none transition-opacity first:rounded-l last:rounded-r focus-visible:ring-2 focus-visible:ring-ring',
              part.className,
              active !== null && active !== index && 'opacity-40',
            )}
            onMouseEnter={() => setActive(index)}
            onFocus={() => setActive(index)}
            onBlur={() => setActive(null)}
          />
        ))}
      </div>
      {current && active !== null && (
        <div
          role="tooltip"
          style={{ left: `clamp(6rem, ${centerOf(active)}%, calc(100% - 6rem))` }}
          className="pointer-events-none absolute bottom-full z-10 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-popover px-3 py-2 text-xs shadow-md ring-1 ring-border"
        >
          <Breakdown part={current} />
        </div>
      )}
    </div>
  )
}

/** One full-width card, built from the same Stat rows as the other pages' cards so it keeps their height. */
const TreasurySummary = ({ parts }: { parts: Part[] }) => {
  const total = parts.reduce((sum, part) => sum + part.value, 0)
  return (
    <Panel>
      <Stat
        label="Total"
        value={formatCompactUsd(total)}
        bar={<StackedBar parts={parts} />}
        caption={
          <span className="flex flex-wrap items-center gap-x-5">
            {parts.map((part) => (
              <span key={part.label} className="flex items-center gap-1.5">
                <span aria-hidden className={cn('size-2 shrink-0 rounded-full', part.className)} />
                {part.label}
                <span className="font-medium text-foreground tabular-nums">{part.format(part.value)}</span>
                <span className="tabular-nums">{percent(part.value, total)}</span>
              </span>
            ))}
          </span>
        }
        testId="unified-treasury-summary"
      />
    </Panel>
  )
}

/** Masks every dollar amount on the page and in its drawer and dialog; rates and TVL stay visible. */
const useHiddenBalances = () => {
  const [isHidden, setHidden] = useState(false)
  setBalancesHidden(isHidden)
  const button = (
    <Button
      variant="outline"
      size="icon"
      onClick={() => setHidden((current) => !current)}
      aria-label={isHidden ? DEFI_V1_COPY.balances.show : DEFI_V1_COPY.balances.hide}
      aria-pressed={isHidden}
      data-testid="unified-hide-balances"
    >
      {isHidden ? <EyeOff /> : <Eye />}
    </Button>
  )
  return button
}

const COLUMNS = ['Net APY', 'Strategy', 'Exit time', 'Networks']
const COLUMN_WIDTHS = ['', 'w-40', 'w-32', 'w-28', 'w-24', 'w-56', 'w-28']
const BAND_CELL = 'bg-foreground/[0.03] py-0!'
const BAND_LABEL = 'text-xs font-semibold uppercase text-muted-foreground'
const PREVIEW_OPPORTUNITIES = 4

const stop = (action: () => void) => (event: MouseEvent) => {
  event.stopPropagation()
  action()
}

const BREAKDOWN_ROWS = 5

/** Deposited and earned in one line; hovering shows what each Safe holds in it. */
const PositionValue = ({ position, isAcrossSafes }: { position: Position; isAcrossSafes: boolean }) => (
  <HoverCard>
    <HoverCardTrigger
      delay={150}
      render={
        <span
          className="flex w-fit cursor-default items-center gap-2 tabular-nums"
          onClick={(event) => event.stopPropagation()}
          data-testid="unified-position-value"
        />
      }
    >
      <span className="font-semibold underline decoration-muted-foreground/50 decoration-dotted underline-offset-4">
        {formatCompactUsd(position.invested)}
      </span>
      {position.earned > 0 && <Badge variant="brand">+{formatCompactUsd(position.earned)}</Badge>}
    </HoverCardTrigger>
    <HoverCardContent className="flex w-72 flex-col gap-2 text-xs">
      <span className="flex justify-between gap-4 font-medium">
        <span>Deposited</span>
        <span className="tabular-nums">{formatUsd(position.invested)}</span>
      </span>
      <span className="flex justify-between gap-4">
        <span className="text-muted-foreground">Earned so far</span>
        <span className="text-success-strong tabular-nums">+{formatUsd(position.earned)}</span>
      </span>
      {isAcrossSafes && (
        <ul className="flex flex-col gap-1 border-t border-border pt-2 tabular-nums">
          <li className="text-muted-foreground">In {formatSafeCount(position.safes.length)}</li>
          {position.bySafe.slice(0, BREAKDOWN_ROWS).map(({ safe, invested }) => (
            <li key={safe.safe} className="flex justify-between gap-4">
              <span className="truncate">{safe.name}</span>
              <span>{formatCompactUsd(invested)}</span>
            </li>
          ))}
          {position.bySafe.length > BREAKDOWN_ROWS && (
            <li className="text-muted-foreground">{position.bySafe.length - BREAKDOWN_ROWS} more</li>
          )}
        </ul>
      )}
    </HoverCardContent>
  </HoverCard>
)

const ShelfRowView = ({
  row,
  isAcrossSafes,
  onOpen,
  onDeposit,
  appsHref,
}: {
  row: ShelfRow
  isAcrossSafes: boolean
  onOpen: (row: ShelfRow) => void
  onDeposit: (row: ShelfRow) => void
  appsHref?: Href
}) => {
  const { position } = row
  return (
    <TableRow
      className={cn(!row.viaApp && 'cursor-pointer')}
      onClick={row.viaApp ? undefined : () => onOpen(row)}
      data-testid={`unified-treasury-row-${row.id}`}
    >
      <TableCell>
        <div className="flex min-w-0 items-center gap-3">
          <OpportunityMark opportunity={row} invested={Boolean(position)} />
          <div className="flex min-w-0 flex-col">
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate font-medium text-foreground">{row.name}</span>
              {row.viaApp && (
                <Badge variant="outline" size="sm">
                  Via app
                </Badge>
              )}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{row.asset}</span> ·{' '}
              {[row.runBy, row.curator, row.kyc && 'KYC'].filter(Boolean).join(' · ')}
            </span>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <ApyValue opportunity={row} />
      </TableCell>
      <TableCell>
        <ClassBadge type={row.type} />
      </TableCell>
      <TableCell>
        <span className="flex min-w-0 items-center gap-1.5">
          <Clock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate">{row.exitShort}</span>
        </span>
      </TableCell>
      <TableCell>
        <ChainLogos chainIds={chainIdsOf(row)} />
      </TableCell>
      <TableCell>
        {position ? (
          <PositionValue position={position} isAcrossSafes={isAcrossSafes} />
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell className="text-right">
        {row.viaApp ? (
          appsHref && (
            <Button
              variant="outline"
              size="xs"
              nativeButton={false}
              render={<Link href={appsHref} aria-label={`Open the app that holds ${row.name}`} />}
            >
              Open app
            </Button>
          )
        ) : (
          <Button
            variant="outline"
            size="xs"
            onClick={stop(() => (position ? onOpen(row) : onDeposit(row)))}
            aria-label={`${position ? 'Manage' : 'Deposit into'} ${row.name}`}
          >
            {position ? 'Manage' : 'Deposit'}
          </Button>
        )}
      </TableCell>
    </TableRow>
  )
}

const ShelfTable = ({
  deposits,
  opportunities,
  isAcrossSafes,
  onOpen,
  onDeposit,
  appsHref,
  isFree = false,
}: {
  deposits: ShelfRow[]
  opportunities: ShelfRow[]
  isAcrossSafes: boolean
  onOpen: (row: ShelfRow) => void
  onDeposit: (row: ShelfRow) => void
  appsHref?: Href
  /** Free: the shelf alone, with no deposits and no position column to fill. */
  isFree?: boolean
}) => (
  <Card radius="xl" size="none" bordered className={shellCss.surfaceCard}>
    <CardContent>
      <Table
        aria-label="Positions and opportunities"
        variant="panel"
        className="table-fixed min-w-[1040px] [&_td]:px-4 [&_th]:px-4"
      >
        <colgroup>
          {COLUMN_WIDTHS.map((width, index) => (
            <col key={index} className={width || undefined} />
          ))}
        </colgroup>
        <TableHeader>
          <TableRow data-no-hover>
            <TableHead className="text-xs text-muted-foreground">
              {isFree ? 'Opportunities' : 'Positions'}
              <Badge variant="subtle" className="ml-2">
                {isFree ? opportunities.length : deposits.length}
              </Badge>
            </TableHead>
            {COLUMNS.map((column) => (
              <TableHead key={column} className="text-xs text-muted-foreground">
                {column}
              </TableHead>
            ))}
            <TableHead className="text-xs text-muted-foreground">{!isFree && 'Your position'}</TableHead>
            <TableHead>
              <span className="sr-only">Action</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {!isFree && deposits.length === 0 && (
            <TableRow data-no-hover>
              <TableCell colSpan={COLUMN_WIDTHS.length} className="py-6 text-center text-muted-foreground">
                Nothing deposited yet
              </TableCell>
            </TableRow>
          )}
          {deposits.map((row) => (
            <ShelfRowView
              key={row.id}
              row={row}
              isAcrossSafes={isAcrossSafes}
              onOpen={onOpen}
              onDeposit={onDeposit}
              appsHref={appsHref}
            />
          ))}
          {isFree &&
            opportunities.map((row) => (
              <ShelfRowView
                key={row.id}
                row={row}
                isAcrossSafes={isAcrossSafes}
                onOpen={onOpen}
                onDeposit={onDeposit}
                appsHref={appsHref}
              />
            ))}
          {!isFree && opportunities.length > 0 && (
            <Fragment>
              <TableRow data-no-hover data-no-divider>
                <TableCell className={`rounded-l-lg ${BAND_CELL}`}>
                  <div className="flex min-h-10 items-center gap-2">
                    <span className={BAND_LABEL}>Opportunities</span>
                    <Badge variant="subtle">{opportunities.length}</Badge>
                  </div>
                </TableCell>
                {COLUMNS.map((column) => (
                  <TableCell key={column} className={cn(BAND_LABEL, BAND_CELL)}>
                    {column}
                  </TableCell>
                ))}
                <TableCell colSpan={2} className={`rounded-r-lg ${BAND_CELL}`} />
              </TableRow>
              {opportunities.map((row) => (
                <ShelfRowView
                  key={row.id}
                  row={row}
                  isAcrossSafes={isAcrossSafes}
                  onOpen={onOpen}
                  onDeposit={onDeposit}
                  appsHref={appsHref}
                />
              ))}
            </Fragment>
          )}
        </TableBody>
      </Table>
    </CardContent>
  </Card>
)

const TYPE_OPTIONS = [
  { value: 'all', label: 'All strategies' },
  ...(Object.keys(DEFI_V1_COPY.assetType) as AssetType[]).map((type) => ({
    value: type,
    label: DEFI_V1_COPY.assetType[type].label,
  })),
]

const ASSET_OPTIONS = ['all', 'USDC', 'ETH']

const matches = (row: ShelfRow, query: string) =>
  [row.name, row.asset, row.runBy, row.curator ?? ''].some((text) => text.toLowerCase().includes(query.toLowerCase()))

/**
 * Treasury: is your money working, and where could idle money go. Your deposits and the shelf in one table, for one
 * Safe or every Safe in the Workspace. A row opens the DES-201 fact sheet; Deposit, Swap and Bridge open its dialog.
 */
const FullTreasuryPage = ({ shell }: { shell: Shell }): ReactElement => {
  const hideBalancesButton = useHiddenBalances()
  const isAcrossSafes = !shell.safe
  const safeSummary = useSafeHoldings(shell.pickedSafe)
  const workspaceSummary = useWorkspaceHoldings(isAcrossSafes ? shell.workspace.safes : [])
  const { holdings } = isAcrossSafes ? workspaceSummary : safeSummary
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [assetFilter, setAssetFilter] = useState('all')
  const [isShowingAll, setShowingAll] = useState(false)

  const shelf = buildShelf(holdings)
  const idle = holdings.filter((h) => !h.position)
  const idleSlices = sumByLabel(idle.map((h) => ({ label: h.symbol, value: h.value })))
  const parts: Part[] = [
    {
      label: 'Idle',
      value: idle.reduce((sum, h) => sum + h.value, 0),
      className: 'bg-foreground/25',
      format: formatCompactUsd,
      breakdown: shade(idleSlices, ['bg-foreground/50', 'bg-foreground/30', 'bg-foreground/15']),
    },
    {
      label: 'Deposited',
      value: shelf.deposits.reduce((sum, row) => sum + (row.position?.invested ?? 0), 0),
      className: 'bg-badge-dot-success',
      format: formatCompactUsd,
      breakdown: shade(
        shelf.deposits.map((row) => ({ label: row.name, value: row.position?.invested ?? 0 })),
        ['bg-badge-dot-success', 'bg-badge-dot-success/60', 'bg-badge-dot-success/30'],
      ),
    },
    {
      label: 'Earned',
      value: shelf.deposits.reduce((sum, row) => sum + (row.position?.earned ?? 0), 0),
      className: 'bg-chart-3',
      format: formatUsd,
      breakdown: shade(
        shelf.deposits.map((row) => ({ label: row.name, value: row.position?.earned ?? 0 })),
        ['bg-chart-3', 'bg-chart-3/60', 'bg-chart-3/30'],
      ),
    },
  ]

  const isShown = (row: ShelfRow) =>
    matches(row, query) &&
    (typeFilter === 'all' || row.type === typeFilter) &&
    (assetFilter === 'all' || row.asset === assetFilter)
  const filterCount = (typeFilter !== 'all' ? 1 : 0) + (assetFilter !== 'all' ? 1 : 0)
  const deposits = shelf.deposits.filter(isShown)
  const allOpportunities = shelf.opportunities.filter(isShown)
  const isPreview = !isShowingAll && !query && !filterCount && allOpportunities.length > PREVIEW_OPPORTUNITIES
  const opportunities = isPreview ? allOpportunities.slice(0, PREVIEW_OPPORTUNITIES) : allOpportunities
  const listed: ShelfRow[] = [...deposits, ...opportunities]
  const { open, openHub, overlays } = useTreasuryOverlays({
    shell,
    holdings,
    list: listed.filter((row) => !row.viaApp),
  })
  const firstSafe = shell.safe ?? shell.workspace.safes[0]?.safe
  const apps = linkTo(shell, 'apps', firstSafe)

  return (
    <main className={PAGE_MAIN_CLASS} data-testid="unified-treasury-page">
      <MoneyPageHeader
        shell={shell}
        title="Treasury"
        subtitle={
          isAcrossSafes
            ? `What earns and what sits idle across ${formatSafeCount(shell.workspace.safes.length)}`
            : undefined
        }
      />

      <TreasurySummary parts={parts} />

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <InputGroup variant="search" className="min-w-48 flex-1">
            <InputGroupAddon align="inline-start">
              <Search className="size-4" aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search deposits, opportunities and providers"
              aria-label="Search deposits and opportunities"
            />
          </InputGroup>
          <div className="flex flex-wrap items-center gap-2">
            {hideBalancesButton}
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" data-testid="unified-treasury-filter" />}>
                <ListFilter />
                Filter
                {filterCount > 0 && <Badge variant="subtle">{filterCount}</Badge>}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Strategy</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={typeFilter} onValueChange={(value) => setTypeFilter(value as string)}>
                    {TYPE_OPTIONS.map((option) => (
                      <DropdownMenuRadioItem key={option.value} value={option.value}>
                        {option.label}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Asset</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={assetFilter}
                    onValueChange={(value) => setAssetFilter(value as string)}
                  >
                    {ASSET_OPTIONS.map((asset) => (
                      <DropdownMenuRadioItem key={asset} value={asset}>
                        {asset === 'all' ? 'All assets' : asset}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" onClick={() => openHub('swap')}>
              <Repeat2 aria-hidden />
              Swap
            </Button>
            <Button variant="outline" onClick={() => openHub('bridge')}>
              <Orbit aria-hidden />
              Bridge
            </Button>
            <Button size="action" onClick={() => openHub('deposit')}>
              <Plus className="text-green-500" aria-hidden />
              Deposit
            </Button>
          </div>
        </div>

        <ShelfTable
          deposits={deposits}
          opportunities={opportunities}
          isAcrossSafes={isAcrossSafes}
          onOpen={open}
          onDeposit={(row) => openHub('deposit', row)}
          appsHref={apps}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          {isPreview ? (
            <Button variant="ghost" size="sm" onClick={() => setShowingAll(true)}>
              Show all {allOpportunities.length} opportunities
            </Button>
          ) : (
            <span />
          )}
          {apps && (
            <Button variant="ghost-muted" size="sm" nativeButton={false} render={<Link href={apps} />}>
              Looking for something else? Browse DeFi apps
            </Button>
          )}
        </div>
      </section>

      {overlays}
    </main>
  )
}

/**
 * Free Treasury: the shelf, with Deposit from any one Safe. Deposits and earnings across Safes need the positions API
 * for every Safe, so they wait for Starter.
 */
const FreeTreasuryPage = ({ shell }: { shell: Shell }): ReactElement => {
  const hideBalancesButton = useHiddenBalances()
  const { safes } = shell.workspace
  const [query, setQuery] = useState('')
  const [isShowingAll, setShowingAll] = useState(false)
  const all = buildShelf([]).opportunities.filter((row) => matches(row, query))
  const isPreview = !isShowingAll && !query && all.length > PREVIEW_OPPORTUNITIES
  const opportunities = isPreview ? all.slice(0, PREVIEW_OPPORTUNITIES) : all
  const { open, openHub, overlays } = useTreasuryOverlays({ shell, holdings: [], list: opportunities })
  const total = safes.reduce((sum, safe) => sum + (Number.isFinite(safe.balance) ? safe.balance : 0), 0)
  const best = all[0]
  const apps = linkTo(shell, 'apps', safes[0]?.safe)

  return (
    <main className={PAGE_MAIN_CLASS} data-testid="unified-free-treasury">
      <MoneyPageHeader
        shell={shell}
        title="Treasury"
        subtitle={`Put idle cash to work, from any of your ${formatSafeCount(safes.length)}`}
      />
      <Panel>
        <Stat
          label="Total value"
          value={formatCompactUsd(total)}
          caption={
            best
              ? `Best rate on the shelf: ${formatApy(best.apy)} on ${best.asset}, with ${best.name}`
              : `Across ${formatSafeCount(safes.length)}`
          }
          testId="unified-free-treasury-total"
        />
      </Panel>
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <InputGroup variant="search" className="min-w-48 flex-1">
            <InputGroupAddon align="inline-start">
              <Search className="size-4" aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search opportunities and providers"
              aria-label="Search opportunities"
            />
          </InputGroup>
          <div className="flex flex-wrap items-center gap-2">
            {hideBalancesButton}
            <Button variant="outline" onClick={() => openHub('swap')}>
              <Repeat2 aria-hidden />
              Swap
            </Button>
            <Button variant="outline" onClick={() => openHub('bridge')}>
              <Orbit aria-hidden />
              Bridge
            </Button>
            <Button size="action" onClick={() => openHub('deposit')}>
              <Plus className="text-green-500" aria-hidden />
              Deposit
            </Button>
          </div>
        </div>
        <ShelfTable
          deposits={[]}
          opportunities={opportunities}
          isAcrossSafes
          onOpen={open}
          onDeposit={(row) => openHub('deposit', row)}
          appsHref={apps}
          isFree
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {isPreview ? (
            <Button variant="ghost" size="sm" onClick={() => setShowingAll(true)}>
              Show all {all.length} opportunities
            </Button>
          ) : (
            <span />
          )}
          <PlanNote shell={shell}>See your deposits and what they’ve earned across Safes</PlanNote>
        </div>
      </section>
      {overlays}
    </main>
  )
}

/** Below Starter the Workspace's Treasury is its Free version; a Safe's own Treasury is always the full page. */
export const TreasuryPage = ({ shell }: { shell: Shell }): ReactElement =>
  !shell.safe && isFreeView(SHELL_PAGES.earn, shell.context) ? (
    <FreeTreasuryPage shell={shell} />
  ) : (
    <FullTreasuryPage shell={shell} />
  )
