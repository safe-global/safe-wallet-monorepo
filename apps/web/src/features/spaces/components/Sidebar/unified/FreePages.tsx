import { useState, type ReactElement, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowRight, Plus, Search, Sparkles, X } from 'lucide-react'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@safe-global/views/components/ui/input-group'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@safe-global/views/components/ui/table'
import { cn } from '@safe-global/views/utils/cn'
import shellCss from '../styles.module.css'
import { ChainLogos } from './ChainLogos'
import { formatSafeCount, getSafeAddress, getSafeSwitcherDetails, shortAddress, type MockSafe } from './fixtures'
import { PAGE_MAIN_CLASS, usd } from './HomePages'
import { NewMenu } from './NewMenu'
import { MoneyPageHeader } from './PageTabs'
import { getQueuedForSafe } from './queue/QueuePage'
import { getShellLink, PLAN_NAMES, type ShellPageKey } from './shellPages'
import { COLUMN_SPLIT, Stat, StatCard } from './StatCard'
import type { Shell } from './useShell'

// Free pages show only what Free already loads for every Safe: its value, signers, threshold and pending counts.

const percent = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)}%` : '0%')

const linkTo = (shell: Shell, key: ShellPageKey, safe?: string) => {
  const link = getShellLink(key, { ...shell.context, safe })
  return link.kind === 'pickSafe' ? undefined : link.href
}

/** A quiet line under a Free page's table: what the next plan adds there, linking to Plans. */
export const PlanNote = ({ shell, children }: { shell: Shell; children: ReactNode }): ReactElement | null => {
  const href = linkTo(shell, 'plan')
  if (!href) return null
  return (
    <Link
      href={href}
      className="group/note inline-flex w-fit items-center gap-1.5 rounded-sm text-xs text-muted-foreground outline-hidden hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      data-testid="unified-plan-note"
    >
      <Sparkles className="size-3.5" aria-hidden />
      {children} with {PLAN_NAMES.starter}
      <ArrowRight className="size-3.5 transition-transform group-hover/note:translate-x-0.5" aria-hidden />
    </Link>
  )
}

export const NewAction = ({ shell }: { shell: Shell }): ReactElement => (
  <NewMenu shell={shell} align="end" openOnHover={false} trigger={<Button size="action" />}>
    <Plus className="text-green-500" aria-hidden />
    New
  </NewMenu>
)

export const SafeSearch = ({ query, onQuery }: { query: string; onQuery: (value: string) => void }) => (
  <InputGroup variant="search" className="min-w-48 flex-1">
    <InputGroupAddon align="inline-start">
      <Search className="size-4" aria-hidden />
    </InputGroupAddon>
    <InputGroupInput
      type="search"
      aria-label="Search Safes"
      placeholder="Search Safes"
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
)

type Column = { label: string; width: string; isRight?: boolean; cell: (safe: MockSafe) => ReactNode }

/** One row per Safe, the same table on each Free page, with one action that opens that Safe's own page. */
const SafesByValue = ({
  shell,
  safes,
  columns,
  action,
}: {
  shell: Shell
  safes: MockSafe[]
  columns: Column[]
  action: { label: string; page: ShellPageKey }
}) => (
  <Card radius="xl" size="none" bordered className={shellCss.surfaceCard}>
    <CardContent>
      <Table aria-label="Safes" variant="panel" className="table-fixed min-w-[760px] [&_td]:px-4 [&_th]:px-4">
        <colgroup>
          <col />
          {columns.map((column) => (
            <col key={column.label} className={column.width} />
          ))}
          <col className="w-28" />
        </colgroup>
        <TableHeader>
          <TableRow data-no-hover>
            <TableHead className="text-xs text-muted-foreground">
              Safes
              <Badge variant="subtle" className="ml-2">
                {safes.length}
              </Badge>
            </TableHead>
            {columns.map((column) => (
              <TableHead
                key={column.label}
                className={cn('text-xs text-muted-foreground', column.isRight && 'text-right')}
              >
                {column.label}
              </TableHead>
            ))}
            <TableHead>
              <span className="sr-only">Action</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {safes.length === 0 && (
            <TableRow data-no-hover>
              <TableCell colSpan={columns.length + 2} className="py-6 text-center text-muted-foreground">
                No Safes match
              </TableCell>
            </TableRow>
          )}
          {safes.map((safe) => {
            const href = linkTo(shell, action.page, safe.safe)
            return (
              <TableRow key={safe.safe} data-testid="unified-free-row">
                <TableCell>
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="shrink-0">
                      <Identicon address={getSafeAddress(safe.safe)} size={32} />
                    </span>
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-medium text-foreground">{safe.name}</span>
                      <span className="truncate text-xs text-muted-foreground">{shortAddress(safe.safe)}</span>
                    </div>
                  </div>
                </TableCell>
                {columns.map((column) => (
                  <TableCell key={column.label} className={cn(column.isRight && 'text-right')}>
                    {column.cell(safe)}
                  </TableCell>
                ))}
                <TableCell className="text-right">
                  {href && (
                    <Button
                      variant="outline"
                      size="xs"
                      nativeButton={false}
                      render={<Link href={href} aria-label={`${action.label} ${safe.name}`} />}
                    >
                      {action.label}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </CardContent>
  </Card>
)

const useSafeSearch = (safes: MockSafe[]) => {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const shown = safes.filter((safe) => !needle || safe.name.toLowerCase().includes(needle))
  return { query, setQuery, shown }
}

const networksOf = (safe: MockSafe) => getSafeSwitcherDetails(safe, false).chainIds

/** Free Assets: what each Safe is worth and the total. Tokens and positions across Safes need a call per Safe. */
export const FreeAssetsPage = ({ shell }: { shell: Shell }): ReactElement => {
  const { safes } = shell.workspace
  const value = (safe: MockSafe) => (Number.isFinite(safe.balance) ? safe.balance : 0)
  const total = safes.reduce((sum, safe) => sum + value(safe), 0)
  const byValue = [...safes].sort((a, b) => value(b) - value(a))
  const largest = byValue[0]
  const networks = new Set(safes.flatMap(networksOf)).size
  const { query, setQuery, shown } = useSafeSearch(byValue)

  return (
    <main className={PAGE_MAIN_CLASS} data-testid="unified-free-assets">
      <MoneyPageHeader
        shell={shell}
        title="Assets"
        subtitle={`What each of your ${formatSafeCount(safes.length)} holds`}
      />
      <StatCard>
        <Stat
          label="Total value"
          value={usd(total)}
          caption={`Across ${formatSafeCount(safes.length)}`}
          testId="unified-free-total"
        />
        <Stat
          label="Safes"
          value={safes.length}
          caption={`On ${networks} networks`}
          className={COLUMN_SPLIT[1]}
          testId="unified-free-safes"
        />
        <Stat
          label="Largest"
          value={largest?.name ?? '–'}
          caption={largest ? `${usd(value(largest))}, ${percent(value(largest), total)} of the total` : ''}
          className={COLUMN_SPLIT[2]}
          testId="unified-free-largest"
        />
        <Stat
          label="Average per Safe"
          value={usd(safes.length ? total / safes.length : 0)}
          caption="Open a Safe for its tokens"
          className={COLUMN_SPLIT[3]}
          testId="unified-free-average"
        />
      </StatCard>
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <SafeSearch query={query} onQuery={setQuery} />
          <NewAction shell={shell} />
        </div>
        <SafesByValue
          shell={shell}
          safes={shown}
          action={{ label: 'Open', page: 'assets' }}
          columns={[
            { label: 'Networks', width: 'w-28', cell: (safe) => <ChainLogos chainIds={networksOf(safe)} /> },
            {
              label: 'Value',
              width: 'w-32',
              isRight: true,
              cell: (safe) => <span className="font-semibold tabular-nums">{usd(value(safe))}</span>,
            },
            {
              label: 'Share',
              width: 'w-24',
              isRight: true,
              cell: (safe) => (
                <span className="text-xs text-muted-foreground tabular-nums">{percent(value(safe), total)}</span>
              ),
            },
          ]}
        />
        <PlanNote shell={shell}>See every token and position across your Safes in one table</PlanNote>
      </section>
    </main>
  )
}

/** Free Transactions: what's pending in each Safe and what waits on you. The combined queue fetches every Safe's. */
export const FreeTransactionsPage = ({ shell }: { shell: Shell }): ReactElement => {
  const { safes } = shell.workspace
  const pendingOf = (safe: MockSafe) => getQueuedForSafe(safe.name).count
  const toSignOf = (safe: MockSafe) => getSafeSwitcherDetails(safe, false).pending
  const byWaiting = [...safes].sort((a, b) => toSignOf(b) - toSignOf(a) || pendingOf(b) - pendingOf(a))
  const pending = safes.reduce((sum, safe) => sum + pendingOf(safe), 0)
  const toSign = safes.reduce((sum, safe) => sum + toSignOf(safe), 0)
  const withPending = safes.filter((safe) => pendingOf(safe) > 0).length
  const singleSigner = safes.filter((safe) => safe.threshold === 1).length
  const { query, setQuery, shown } = useSafeSearch(byWaiting)

  return (
    <main className={PAGE_MAIN_CLASS} data-testid="unified-free-transactions">
      <MoneyPageHeader
        shell={shell}
        title="Transactions"
        subtitle={`What's pending in each of your ${formatSafeCount(safes.length)}`}
      />
      <StatCard>
        <Stat
          label="Pending"
          value={pending}
          caption={`In ${withPending} of ${safes.length} Safes`}
          testId="unified-free-pending"
        />
        <Stat
          label="Waiting on you"
          value={toSign}
          caption={toSign ? 'Your signature is next' : 'Nothing to sign'}
          className={COLUMN_SPLIT[1]}
          testId="unified-free-to-sign"
        />
        <Stat
          label="Safes with pending"
          value={withPending}
          caption={`${safes.length - withPending} with nothing waiting`}
          className={COLUMN_SPLIT[2]}
          testId="unified-free-with-pending"
        />
        <Stat
          label="Single-signer Safes"
          value={singleSigner}
          caption={singleSigner ? 'One signature moves funds' : 'Every Safe needs two or more'}
          className={COLUMN_SPLIT[3]}
          testId="unified-free-single-signer"
        />
      </StatCard>
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <SafeSearch query={query} onQuery={setQuery} />
          <NewAction shell={shell} />
        </div>
        <SafesByValue
          shell={shell}
          safes={shown}
          action={{ label: 'Review', page: 'transactions' }}
          columns={[
            {
              label: 'Waiting on you',
              width: 'w-36',
              cell: (safe) =>
                toSignOf(safe) ? (
                  <Badge variant="warning">{toSignOf(safe)} to sign</Badge>
                ) : (
                  <span className="text-muted-foreground">—</span>
                ),
            },
            {
              label: 'Pending',
              width: 'w-28',
              isRight: true,
              cell: (safe) => <span className="tabular-nums">{pendingOf(safe) || '—'}</span>,
            },
            {
              label: 'Signers',
              width: 'w-28',
              isRight: true,
              cell: (safe) => (
                <span className="tabular-nums">
                  {safe.threshold} of {safe.owners}
                </span>
              ),
            },
          ]}
        />
        <PlanNote shell={shell}>See every Safe’s queue in one list, and its history</PlanNote>
      </section>
    </main>
  )
}
