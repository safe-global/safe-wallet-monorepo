import { Fragment, useState, type ReactElement, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowDown, ArrowUp, ArrowUpDown, ListFilter, Plus, Rows3, Search, X } from 'lucide-react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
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
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@safe-global/views/components/ui/input-group'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@safe-global/views/components/ui/table'
import { cn } from '@safe-global/views/utils/cn'
import FiatValue from '@/components/common/FiatValue'
import TokenIcon from '@/components/common/TokenIcon'
import { formatSafeCount, type MockSafe } from './fixtures'
import { formatApy, useSafeHoldings, useWorkspaceHoldings, type Holding, type PositionKind } from './holdings'
import { PAGE_MAIN_CLASS, usd } from './HomePages'
import { NewMenu } from './NewMenu'
import { PageTabs } from './PageTabs'
import { isSafeInPage } from './scenario'
import { getShellLink, type ShellPageKey } from './shellPages'
import { COLUMN_SPLIT, ShareBar, Stat, StatCard } from './StatCard'
import { useTreasuryOverlays } from './TreasuryOverlays'
import { buildShelf, opportunityFor } from './treasuryShelf'
import shellCss from '../styles.module.css'
import type { Shell } from './useShell'

const percent = (part: number, total: number): string => (total ? `${Math.round((part / total) * 100)}%` : '0%')

const hrefFor = (shell: Shell, key: ShellPageKey, safe?: string) => {
  const link = getShellLink(key, { ...shell.context, safe: safe ?? shell.context.safe })
  return link.kind === 'pickSafe' ? undefined : link.href
}

/**
 * The page's title, then its tabs or one line of secondary text, at the tabs' height so every page's card starts in the
 * same place. Under the Safe header, which already names the Safe, only the tabs stay.
 */
export const MoneyPageHeader = ({
  shell,
  title,
  subtitle,
  tabs,
}: {
  shell: Shell
  title: string
  subtitle?: string
  tabs?: ReactNode
}) => {
  if (shell.safe && isSafeInPage(shell.scenario)) return tabs ? <>{tabs}</> : null
  return (
    <header className="flex flex-col gap-2">
      <h1 className="text-2xl font-bold">{title}</h1>
      {tabs ?? (subtitle && <p className="flex h-7 items-center text-sm text-muted-foreground">{subtitle}</p>)}
    </header>
  )
}

type Tab = 'tokens' | 'positions'
type KindFilter = 'all' | PositionKind
type GroupBy = 'none' | 'safe' | 'protocol'
type SortKey = 'name' | 'value'
type Sort = { key: SortKey; direction: 'asc' | 'desc' }

/** One row: a token or position, summed across the Safes that hold it unless grouped by Safe. */
type AssetRow = Holding & { key: string; safes: MockSafe[] }

const KIND_LABELS: Record<PositionKind, string> = { deposit: 'Deposits', liquidity: 'Liquidity', debt: 'Debt' }

const BAND_CELL = 'bg-foreground/[0.03] py-0!'
const BAND_LABEL = 'text-xs font-semibold uppercase text-muted-foreground'
const ROW_REVEAL =
  'opacity-0 transition-opacity group-hover/row:opacity-100 group-focus-within/row:opacity-100 [@media(hover:none)]:opacity-100'

const sumAcrossSafes = (holdings: Holding[]): AssetRow[] =>
  Object.values(
    holdings.reduce<Record<string, AssetRow>>((rows, h) => {
      const row = rows[h.name] ?? { ...h, key: h.name, value: 0, amount: undefined, safes: [] }
      row.value += h.value
      if (!row.safes.includes(h.safe)) row.safes.push(h.safe)
      rows[h.name] = row
      return rows
    }, {}),
  )

const safeNames = (safes: MockSafe[]) =>
  safes.length > 2 ? `${safes[0].name}, ${safes[1].name} +${safes.length - 2}` : safes.map((s) => s.name).join(', ')

const sortRows = (rows: AssetRow[], { key, direction }: Sort) =>
  [...rows].sort((a, b) => {
    const order = key === 'name' ? a.name.localeCompare(b.name) : a.value - b.value
    return direction === 'asc' ? order : -order
  })

const SortHeader = ({
  label,
  sortKey,
  sort,
  onSort,
}: {
  label: string
  sortKey: SortKey
  sort: Sort
  onSort: (key: SortKey) => void
}) => {
  const direction = sort.key === sortKey ? sort.direction : undefined
  const Icon = direction === 'asc' ? ArrowUp : direction === 'desc' ? ArrowDown : ArrowUpDown
  return (
    <button
      type="button"
      className={cn(
        'group -mx-1 inline-flex items-center gap-1 rounded px-1 hover:text-foreground',
        direction && 'text-foreground',
      )}
      onClick={() => onSort(sortKey)}
      aria-label={`Sort by ${label.toLowerCase()}`}
    >
      {label}
      <Icon className={cn('size-3.5', !direction && 'opacity-0 group-hover:opacity-100')} aria-hidden />
    </button>
  )
}

/** What a position is: a deposit with its rate, a liquidity pool, or a loan, with its protocol. */
const PositionBadge = ({ row }: { row: Holding }) => {
  if (row.position === 'liquidity') return <Badge variant="info">{row.protocol} · Liquidity</Badge>
  if (row.position === 'debt') return <Badge variant="warning">{row.protocol} · Borrowed</Badge>
  return (
    <Badge variant="mint">
      {row.protocol}
      {row.apy !== undefined && ` · ${formatApy(row.apy)}`}
    </Badge>
  )
}

const AssetRowView = ({
  row,
  total,
  showHeldIn,
  isPositions,
  swapHref,
  onOpen,
}: {
  row: AssetRow
  total: number
  showHeldIn: boolean
  isPositions: boolean
  swapHref?: ReturnType<typeof hrefFor>
  /** Opens the Treasury drawer: only for deposits Safe can manage. */
  onOpen?: () => void
}) => (
  <TableRow className={cn('group/row', onOpen && 'cursor-pointer')} onClick={onOpen} data-testid="unified-assets-row">
    <TableCell>
      <div className="flex min-w-0 items-center gap-3">
        <TokenIcon logoUri={row.logoUri} tokenSymbol={row.symbol} size={32} />
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-foreground">{row.name}</span>
          <span className="truncate text-xs text-muted-foreground">{row.amount ?? row.symbol}</span>
        </div>
      </div>
    </TableCell>
    {isPositions && (
      <TableCell>
        <PositionBadge row={row} />
      </TableCell>
    )}
    {showHeldIn && (
      <TableCell>
        <span className="block truncate text-sm text-muted-foreground">{safeNames(row.safes)}</span>
      </TableCell>
    )}
    <TableCell className={cn('text-right font-semibold tabular-nums', row.value < 0 && 'text-muted-foreground')}>
      {usd(row.value)}
    </TableCell>
    <TableCell>
      <span className="flex items-center justify-end gap-2">
        <span className="h-1.5 w-12">
          <ShareBar share={total ? Math.max(0, row.value) / total : 0} label="of the total" />
        </span>
        <span className="w-9 text-right text-xs text-muted-foreground tabular-nums">{percent(row.value, total)}</span>
      </span>
    </TableCell>
    <TableCell className="text-right">
      {!isPositions && swapHref && (
        <span className={ROW_REVEAL}>
          <Button
            variant="outline"
            size="xs"
            nativeButton={false}
            render={<Link href={swapHref} aria-label={`Swap ${row.name}`} />}
          >
            Swap
          </Button>
        </span>
      )}
    </TableCell>
  </TableRow>
)

const Toolbar = ({
  query,
  onQuery,
  kindOptions,
  kind,
  onKind,
  safes,
  safe,
  onSafe,
  groupOptions,
  groupBy,
  onGroupBy,
  action,
}: {
  query: string
  onQuery: (value: string) => void
  /** Positions only: deposits, liquidity, debt. */
  kindOptions?: PositionKind[]
  kind: KindFilter
  onKind: (value: KindFilter) => void
  /** Across Safes only. */
  safes?: MockSafe[]
  safe: string
  onSafe: (value: string) => void
  groupOptions: { value: GroupBy; label: string }[]
  groupBy: GroupBy
  onGroupBy: (value: GroupBy) => void
  action: ReactNode
}) => {
  const filterCount = (kind !== 'all' ? 1 : 0) + (safe !== 'all' ? 1 : 0)
  const groupLabel = groupOptions.find((option) => option.value === groupBy)?.label
  return (
    <div className="flex flex-wrap items-center gap-3">
      <InputGroup variant="search" className="min-w-48 flex-1">
        <InputGroupAddon align="inline-start">
          <Search className="size-4" aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label="Search assets"
          placeholder="Search assets, protocols and Safes"
          value={query}
          maxLength={100}
          onChange={(event) => onQuery(event.target.value)}
        />
        {query && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton variant="ghost" size="icon-xs" aria-label="Clear search" onClick={() => onQuery('')}>
              <X />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
      <div className="flex flex-wrap items-center gap-2">
        {(kindOptions || safes) && (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" data-testid="unified-assets-filter" />}>
              <ListFilter />
              Filter
              {filterCount > 0 && <Badge variant="subtle">{filterCount}</Badge>}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              {kindOptions && (
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Type</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={kind} onValueChange={(value) => onKind(value as KindFilter)}>
                    <DropdownMenuRadioItem value="all">All positions</DropdownMenuRadioItem>
                    {kindOptions.map((option) => (
                      <DropdownMenuRadioItem key={option} value={option}>
                        {KIND_LABELS[option]}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
              )}
              {kindOptions && safes && <DropdownMenuSeparator />}
              {safes && (
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Safe</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={safe} onValueChange={(value) => onSafe(value as string)}>
                    <DropdownMenuRadioItem value="all">All Safes</DropdownMenuRadioItem>
                    {safes.map((s) => (
                      <DropdownMenuRadioItem key={s.safe} value={s.safe}>
                        {s.name}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {groupOptions.length > 1 && (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" data-testid="unified-assets-group" />}>
              <Rows3 />
              {groupBy === 'none' ? 'Group' : `Group: ${groupLabel}`}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Group by</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={groupBy} onValueChange={(value) => onGroupBy(value as GroupBy)}>
                  {groupOptions.map((option) => (
                    <DropdownMenuRadioItem key={option.value} value={option.value}>
                      {option.label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {action}
      </div>
    </div>
  )
}

type Group = { key: string; title?: string; rows: AssetRow[] }

/**
 * Assets is the inventory: tokens in one tab, positions (deposits, liquidity and debt) in the other. Positions have no
 * actions here; a deposit Safe manages opens the same drawer as in Treasury.
 */
export const AssetsPage = ({ shell }: { shell: Shell }): ReactElement => {
  const isAcrossSafes = !shell.safe
  const safeSummary = useSafeHoldings(shell.pickedSafe)
  const workspaceSummary = useWorkspaceHoldings(isAcrossSafes ? shell.workspace.safes : [])
  const { holdings, total, positions, idle } = isAcrossSafes ? workspaceSummary : safeSummary
  const [tab, setTab] = useState<Tab>('tokens')
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<KindFilter>('all')
  const [safeFilter, setSafeFilter] = useState('all')
  const [groupBy, setGroupBy] = useState<GroupBy>('none')
  const [sort, setSort] = useState<Sort>({ key: 'value', direction: 'desc' })
  const isPositions = tab === 'positions'

  const managed = buildShelf(holdings).deposits.filter((row) => !row.viaApp)
  const { open, overlays } = useTreasuryOverlays({ shell, holdings, list: managed })

  const tokens = holdings.filter((h) => !h.position)
  const held = holdings.filter((h) => h.position)
  const countOf = (positionKind: PositionKind) =>
    new Set(held.filter((h) => h.position === positionKind).map((h) => h.name)).size
  const kindOptions = (['deposit', 'liquidity', 'debt'] as const).filter((option) => countOf(option) > 0)
  const largest = isAcrossSafes
    ? shell.workspace.safes
        .map((safe) => ({ safe, value: holdings.filter((h) => h.safe === safe).reduce((sum, h) => sum + h.value, 0) }))
        .sort((a, b) => b.value - a.value)[0]
    : undefined
  const top = [...holdings].sort((a, b) => b.value - a.value)[0]

  const needle = query.trim().toLowerCase()
  const filtered = (isPositions ? held : tokens).filter(
    (h) =>
      (!isPositions || kind === 'all' || h.position === kind) &&
      (safeFilter === 'all' || h.safe.safe === safeFilter) &&
      (!needle ||
        [h.name, h.symbol, h.protocol ?? '', h.safe.name].some((text) => text.toLowerCase().includes(needle))),
  )
  const effectiveGroup = !isPositions && groupBy === 'protocol' ? 'none' : groupBy
  const toRows = (items: Holding[]) =>
    sortRows(
      effectiveGroup === 'safe' || !isAcrossSafes
        ? items.map((h) => ({ ...h, key: `${h.safe.safe}-${h.name}`, safes: [h.safe] }))
        : sumAcrossSafes(items),
      sort,
    )
  const totalOf = (rows: AssetRow[]) => rows.reduce((sum, row) => sum + row.value, 0)
  const byValue = (a: Group, b: Group) => totalOf(b.rows) - totalOf(a.rows)
  const groups: Group[] =
    effectiveGroup === 'safe'
      ? shell.workspace.safes
          .map((safe) => ({ key: safe.safe, title: safe.name, rows: toRows(filtered.filter((h) => h.safe === safe)) }))
          .filter((group) => group.rows.length > 0)
          .sort(byValue)
      : effectiveGroup === 'protocol'
        ? [...new Set(filtered.map((h) => h.protocol ?? 'Other'))]
            .map((protocol) => ({
              key: protocol,
              title: protocol,
              rows: toRows(filtered.filter((h) => (h.protocol ?? 'Other') === protocol)),
            }))
            .sort(byValue)
        : [{ key: 'all', rows: toRows(filtered) }]
  const rowCount = groups.reduce((sum, group) => sum + group.rows.length, 0)
  const showHeldIn = isAcrossSafes && effectiveGroup !== 'safe'
  const columns = ['', ...(isPositions ? ['w-48'] : []), ...(showHeldIn ? ['w-56'] : []), 'w-32', 'w-36', 'w-28']
  const groupOptions: { value: GroupBy; label: string }[] = [
    { value: 'none', label: 'None' },
    ...(isPositions ? [{ value: 'protocol' as const, label: 'Protocol' }] : []),
    ...(isAcrossSafes ? [{ value: 'safe' as const, label: 'Safe' }] : []),
  ]
  const onSort = (key: SortKey) =>
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: key === 'name' ? 'asc' : 'desc' },
    )
  const openFor = (row: AssetRow) => {
    if (row.position !== 'deposit') return undefined
    const opportunity = opportunityFor(row)
    return opportunity.viaApp ? undefined : () => open(opportunity)
  }
  const positionKinds = kindOptions.map((option) => `${countOf(option)} ${KIND_LABELS[option].toLowerCase()}`)

  return (
    <main className={PAGE_MAIN_CLASS} data-testid="unified-assets-page">
      <MoneyPageHeader
        shell={shell}
        title="Assets"
        tabs={
          <PageTabs
            label="Assets"
            tabs={[
              { value: 'tokens', label: 'Tokens', count: new Set(tokens.map((h) => h.name)).size },
              { value: 'positions', label: 'Positions', count: new Set(held.map((h) => h.name)).size },
            ]}
            value={tab}
            onChange={(next) => {
              setTab(next)
              setKind('all')
            }}
          />
        }
      />

      <StatCard>
        <Stat
          label="Total value"
          value={isAcrossSafes ? usd(total) : <FiatValue value={total} precise />}
          caption={isAcrossSafes ? `Across ${formatSafeCount(shell.workspace.safes.length)}` : 'In this Safe'}
          testId="unified-assets-total"
        />
        <Stat
          label="Tokens"
          value={usd(idle)}
          caption={`${percent(idle, total)} of the total`}
          className={COLUMN_SPLIT[1]}
          testId="unified-assets-tokens"
        />
        <Stat
          label="Positions"
          value={usd(positions)}
          bar={<ShareBar share={total ? positions / total : 0} label="in positions" />}
          caption={positionKinds.join(', ') || 'None'}
          className={COLUMN_SPLIT[2]}
          testId="unified-assets-positions"
        />
        {isAcrossSafes ? (
          <Stat
            label="Safes"
            value={shell.workspace.safes.length}
            caption={largest ? `Largest: ${largest.safe.name}, ${percent(largest.value, total)}` : ''}
            className={COLUMN_SPLIT[3]}
            testId="unified-assets-safes"
          />
        ) : (
          <Stat
            label="Largest holding"
            value={top?.symbol ?? '–'}
            caption={top ? `${usd(top.value)}, ${percent(top.value, total)} of the total` : ''}
            className={COLUMN_SPLIT[3]}
            testId="unified-assets-largest"
          />
        )}
      </StatCard>

      <section className="flex flex-col gap-4">
        <Toolbar
          query={query}
          onQuery={setQuery}
          kindOptions={isPositions && kindOptions.length > 1 ? [...kindOptions] : undefined}
          kind={kind}
          onKind={setKind}
          safes={isAcrossSafes ? shell.workspace.safes : undefined}
          safe={safeFilter}
          onSafe={setSafeFilter}
          groupOptions={groupOptions}
          groupBy={effectiveGroup}
          onGroupBy={setGroupBy}
          action={
            <NewMenu shell={shell} align="end" openOnHover={false} trigger={<Button size="action" />}>
              <Plus className="text-green-500" aria-hidden />
              New
            </NewMenu>
          }
        />

        <Card radius="xl" size="none" bordered className={shellCss.surfaceCard}>
          <CardContent>
            <Table
              aria-label={isPositions ? 'Positions' : 'Tokens'}
              variant="panel"
              className="table-fixed min-w-[880px] [&_td]:px-4 [&_th]:px-4"
            >
              <colgroup>
                {columns.map((width, index) => (
                  <col key={index} className={width || undefined} />
                ))}
              </colgroup>
              <TableHeader>
                <TableRow data-no-hover>
                  <TableHead className="text-xs text-muted-foreground">
                    <SortHeader
                      label={isPositions ? 'Positions' : 'Tokens'}
                      sortKey="name"
                      sort={sort}
                      onSort={onSort}
                    />
                    <Badge variant="subtle" className="ml-2">
                      {rowCount}
                    </Badge>
                  </TableHead>
                  {isPositions && <TableHead className="text-xs text-muted-foreground">Protocol</TableHead>}
                  {showHeldIn && <TableHead className="text-xs text-muted-foreground">Held in</TableHead>}
                  <TableHead className="text-right text-xs text-muted-foreground">
                    <SortHeader label="Value" sortKey="value" sort={sort} onSort={onSort} />
                  </TableHead>
                  <TableHead className="text-right text-xs text-muted-foreground">Share</TableHead>
                  <TableHead>
                    <span className="sr-only">Action</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rowCount === 0 && (
                  <TableRow data-no-hover>
                    <TableCell colSpan={columns.length} className="py-6 text-center text-muted-foreground">
                      {isPositions && !held.length ? 'No positions yet' : 'Nothing matches'}
                    </TableCell>
                  </TableRow>
                )}
                {groups.map((group) => (
                  <Fragment key={group.key}>
                    {group.title && (
                      <TableRow data-no-hover data-no-divider>
                        <TableCell colSpan={columns.length - 3} className={`rounded-l-lg ${BAND_CELL}`}>
                          <div className="flex min-h-10 items-center gap-2">
                            <span className={BAND_LABEL}>{group.title}</span>
                            <Badge variant="subtle">{group.rows.length}</Badge>
                          </div>
                        </TableCell>
                        <TableCell className={cn('text-right tabular-nums', BAND_LABEL, BAND_CELL)}>
                          {usd(totalOf(group.rows))}
                        </TableCell>
                        <TableCell colSpan={2} className={`rounded-r-lg ${BAND_CELL}`} />
                      </TableRow>
                    )}
                    {group.rows.map((row) => (
                      <AssetRowView
                        key={row.key}
                        row={row}
                        total={total}
                        showHeldIn={showHeldIn}
                        isPositions={isPositions}
                        swapHref={hrefFor(shell, 'swap', row.safes[0]?.safe)}
                        onOpen={openFor(row)}
                      />
                    ))}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </section>

      {overlays}
    </main>
  )
}
