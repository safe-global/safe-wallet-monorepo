import { Fragment, useState, type MouseEvent, type ReactElement } from 'react'
import Link from 'next/link'
import { Clock, Orbit, Repeat2, Search } from 'lucide-react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@safe-global/views/components/ui/input-group'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@safe-global/views/components/ui/table'
import { cn } from '@safe-global/views/utils/cn'
import { formatSafeCount, type MockSafe } from './fixtures'
import { MoneyPageHeader } from './AssetsPage'
import { formatApy, useSafeHoldings, useWorkspaceHoldings } from './holdings'
import { PAGE_MAIN_CLASS, Panel, usd } from './HomePages'
import { getShellLink, type ShellPageKey } from './shellPages'
import { ChainLogos } from './ChainLogos'
import { buildShelf, CATALOGUE, chainIdsOf, type ShelfRow } from './treasuryShelf'
import { MoveFundsDialog, type HubTab } from './defi/components/MoveFundsDialog'
import { OpportunityDrawer } from './defi/components/OpportunityDrawer'
import { SetUpInvestmentFlow } from './defi/components/SetUpInvestmentStepper'
import { ClassBadge, OpportunityMark } from './defi/components/TreasuryTables'
import { OPERATIONS } from './defi/opportunities'
import { operationsFor } from './defi/shelf'
import type { Opportunity } from './defi/types'
import shellCss from '../styles.module.css'
import type { Shell } from './useShell'

const linkTo = (shell: Shell, key: ShellPageKey, safe?: string) => {
  const link = getShellLink(key, { ...shell.context, safe: safe ?? shell.context.safe })
  return link.kind === 'pickSafe' ? undefined : link.href
}

const formatWholeUsd = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value)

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
    <div className="relative" onMouseLeave={() => setActive(null)}>
      <div
        role="img"
        aria-label={shown.map((part) => `${part.label} ${part.format(part.value)}`).join(', ')}
        className="flex h-3 w-full gap-0.5 overflow-hidden rounded"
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

const TreasurySummary = ({ parts }: { parts: Part[] }) => {
  const total = parts.reduce((sum, part) => sum + part.value, 0)
  return (
    <Panel className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3" data-testid="unified-treasury-summary">
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-medium">Total</span>
          <span className="text-2xl font-semibold tabular-nums">{usd(total)}</span>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {parts.map((part) => (
            <div key={part.label} className="flex min-w-0 flex-col gap-0.5">
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span aria-hidden className={cn('size-2 shrink-0 rounded-full', part.className)} />
                {part.label}
                <span className="tabular-nums">· {percent(part.value, total)}</span>
              </span>
              <span className="text-sm font-semibold tabular-nums">{part.format(part.value)}</span>
            </div>
          ))}
        </div>
      </div>
      <StackedBar parts={parts} />
    </Panel>
  )
}

const COLUMNS = ['Net APY', 'Asset type', 'Exit time', 'Networks']
const COLUMN_WIDTHS = ['', 'w-24', 'w-28', 'w-28', 'w-24', 'w-56', 'w-28']
const BAND_CELL = 'bg-foreground/[0.03] py-0!'
const BAND_LABEL = 'text-xs font-semibold uppercase text-muted-foreground'
const PREVIEW_OPPORTUNITIES = 4

const safeNames = (safes: MockSafe[]) =>
  safes.length > 2 ? `${safes[0].name}, ${safes[1].name} +${safes.length - 2}` : safes.map((s) => s.name).join(', ')

const stop = (action: () => void) => (event: MouseEvent) => {
  event.stopPropagation()
  action()
}

const ShelfRowView = ({
  row,
  isAcrossSafes,
  onOpen,
  onDeposit,
}: {
  row: ShelfRow
  isAcrossSafes: boolean
  onOpen: (row: ShelfRow) => void
  onDeposit: (row: ShelfRow) => void
}) => {
  const { position } = row
  return (
    <TableRow className="cursor-pointer" onClick={() => onOpen(row)} data-testid={`unified-treasury-row-${row.id}`}>
      <TableCell>
        <div className="flex min-w-0 items-center gap-3">
          <OpportunityMark opportunity={row} invested={Boolean(position)} />
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-foreground">{row.name}</span>
            <span className="truncate text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{row.asset}</span> ·{' '}
              {[row.runBy, row.curator, row.kyc && 'KYC'].filter(Boolean).join(' · ')}
            </span>
          </div>
        </div>
      </TableCell>
      <TableCell className="font-semibold tabular-nums">{formatApy(row.apy)}</TableCell>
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
          <span className="flex min-w-0 flex-col gap-0.5 tabular-nums">
            <span className="flex items-center gap-2">
              <span className="font-semibold">{usd(position.invested)}</span>
              {position.earned > 0 && <Badge variant="brand">+{usd(position.earned)}</Badge>}
            </span>
            {isAcrossSafes && (
              <span className="truncate text-xs text-muted-foreground">In {safeNames(position.safes)}</span>
            )}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell className="text-right">
        <Button
          variant="outline"
          size="xs"
          onClick={stop(() => (position ? onOpen(row) : onDeposit(row)))}
          aria-label={`${position ? 'Manage' : 'Deposit into'} ${row.name}`}
        >
          {position ? 'Manage' : 'Deposit'}
        </Button>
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
}: {
  deposits: ShelfRow[]
  opportunities: ShelfRow[]
  isAcrossSafes: boolean
  onOpen: (row: ShelfRow) => void
  onDeposit: (row: ShelfRow) => void
}) => (
  <Card radius="xl" size="none" bordered className={shellCss.surfaceCard}>
    <CardContent>
      <Table
        aria-label="Your deposits and opportunities"
        variant="panel"
        className="table-fixed min-w-[960px] [&_td]:px-4 [&_th]:px-4"
      >
        <colgroup>
          {COLUMN_WIDTHS.map((width, index) => (
            <col key={index} className={width || undefined} />
          ))}
        </colgroup>
        <TableHeader>
          <TableRow data-no-hover>
            <TableHead className="text-xs text-muted-foreground">
              Your deposits
              <Badge variant="subtle" className="ml-2">
                {deposits.length}
              </Badge>
            </TableHead>
            {COLUMNS.map((column) => (
              <TableHead key={column} className="text-xs text-muted-foreground">
                {column}
              </TableHead>
            ))}
            <TableHead className="text-xs text-muted-foreground">Your position</TableHead>
            <TableHead>
              <span className="sr-only">Action</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {deposits.length === 0 && (
            <TableRow data-no-hover>
              <TableCell colSpan={COLUMN_WIDTHS.length} className="py-6 text-center text-muted-foreground">
                Nothing deposited yet
              </TableCell>
            </TableRow>
          )}
          {deposits.map((row) => (
            <ShelfRowView key={row.id} row={row} isAcrossSafes={isAcrossSafes} onOpen={onOpen} onDeposit={onDeposit} />
          ))}
          {opportunities.length > 0 && (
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
                />
              ))}
            </Fragment>
          )}
        </TableBody>
      </Table>
    </CardContent>
  </Card>
)

const matches = (row: ShelfRow, query: string) =>
  [row.name, row.asset, row.runBy, row.curator ?? ''].some((text) => text.toLowerCase().includes(query.toLowerCase()))

/**
 * Treasury: is your money working, and where could idle money go. Your deposits and the shelf in one table, for one
 * Safe or every Safe in the Workspace. A row opens the DES-201 fact sheet; Deposit, Swap and Bridge open its dialog.
 */
export const TreasuryPage = ({ shell }: { shell: Shell }): ReactElement => {
  const isAcrossSafes = !shell.safe
  const safeSummary = useSafeHoldings(shell.pickedSafe)
  const workspaceSummary = useWorkspaceHoldings(isAcrossSafes ? shell.workspace.safes : [])
  const { holdings } = isAcrossSafes ? workspaceSummary : safeSummary
  const [query, setQuery] = useState('')
  const [isShowingAll, setShowingAll] = useState(false)
  const [selected, setSelected] = useState<Opportunity | null>(null)
  const [hub, setHub] = useState<{ tab: HubTab; opportunity: Opportunity | null } | null>(null)

  const shelf = buildShelf(holdings)
  const idle = holdings.filter((h) => !h.isDeposit)
  const idleSlices = sumByLabel(idle.map((h) => ({ label: h.symbol, value: h.value })))
  const parts: Part[] = [
    {
      label: 'Idle',
      value: idle.reduce((sum, h) => sum + h.value, 0),
      className: 'bg-foreground/25',
      format: usd,
      breakdown: shade(idleSlices, ['bg-foreground/50', 'bg-foreground/30', 'bg-foreground/15']),
    },
    {
      label: 'Deposited',
      value: shelf.deposits.reduce((sum, row) => sum + (row.position?.invested ?? 0), 0),
      className: 'bg-badge-dot-success',
      format: usd,
      breakdown: shade(
        shelf.deposits.map((row) => ({ label: row.name, value: row.position?.invested ?? 0 })),
        ['bg-badge-dot-success', 'bg-badge-dot-success/60', 'bg-badge-dot-success/30'],
      ),
    },
    {
      label: 'Earned',
      value: shelf.deposits.reduce((sum, row) => sum + (row.position?.earned ?? 0), 0),
      className: 'bg-chart-3',
      format: formatWholeUsd,
      breakdown: shade(
        shelf.deposits.map((row) => ({ label: row.name, value: row.position?.earned ?? 0 })),
        ['bg-chart-3', 'bg-chart-3/60', 'bg-chart-3/30'],
      ),
    },
  ]

  const deposits = shelf.deposits.filter((row) => matches(row, query))
  const allOpportunities = shelf.opportunities.filter((row) => matches(row, query))
  const isPreview = !isShowingAll && !query && allOpportunities.length > PREVIEW_OPPORTUNITIES
  const opportunities = isPreview ? allOpportunities.slice(0, PREVIEW_OPPORTUNITIES) : allOpportunities
  const listed: ShelfRow[] = [...deposits, ...opportunities]
  const selectedRow = selected && listed.find((row) => row.id === selected.id)
  const options = CATALOGUE.filter((o) => o.onShelf || shelf.deposits.some((row) => row.id === o.id))
  const firstSafe = shell.safe ?? shell.workspace.safes[0]?.safe
  const apps = linkTo(shell, 'apps', firstSafe)
  const openHub = (tab: HubTab, opportunity: Opportunity | null = null) => setHub({ tab, opportunity })

  return (
    <main className={PAGE_MAIN_CLASS} data-testid="unified-treasury-page">
      <MoneyPageHeader
        shell={shell}
        title="Treasury"
        subtitle={isAcrossSafes ? `Across ${formatSafeCount(shell.workspace.safes.length)}` : undefined}
        actions={
          <>
            <Button variant="outline" onClick={() => openHub('swap')}>
              <Repeat2 aria-hidden />
              Swap
            </Button>
            <Button variant="outline" onClick={() => openHub('bridge')}>
              <Orbit aria-hidden />
              Bridge
            </Button>
          </>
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
          <Button size="action" onClick={() => openHub('deposit')}>
            Deposit
          </Button>
        </div>

        <ShelfTable
          deposits={deposits}
          opportunities={opportunities}
          isAcrossSafes={isAcrossSafes}
          onOpen={setSelected}
          onDeposit={(row) => openHub('deposit', row)}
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

      <MoveFundsDialog
        open={hub !== null}
        tab={hub?.tab ?? 'deposit'}
        onTabChange={(tab) => setHub((current) => ({ tab, opportunity: current?.opportunity ?? null }))}
        balances={idleSlices}
        deposit={(tabs) => (
          <SetUpInvestmentFlow
            key={hub?.opportunity?.id ?? 'any'}
            tabs={tabs}
            opportunity={hub?.opportunity ?? null}
            options={options}
            nested={shell.hasPro}
            safes={isAcrossSafes ? shell.workspace.safes.map((safe) => safe.name) : undefined}
            onClose={() => setHub(null)}
            onCreate={() => undefined}
            onView={(opportunity) => {
              setHub(null)
              setSelected(opportunity)
            }}
          />
        )}
        onClose={() => setHub(null)}
      />

      <OpportunityDrawer
        opportunity={selected}
        list={listed}
        onNavigate={setSelected}
        locked={false}
        operations={selected ? operationsFor(OPERATIONS, selected.id) : []}
        canCreate={shell.hasPro}
        onDeposit={() => openHub('deposit', selected)}
        holding={
          selectedRow?.position
            ? { invested: selectedRow.position.invested, pending: 0, earned: selectedRow.position.earned }
            : undefined
        }
        onClose={() => setSelected(null)}
        onWithdrawn={() => undefined}
      />
    </main>
  )
}
