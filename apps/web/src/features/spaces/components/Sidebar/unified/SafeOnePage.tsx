import { useState, type ReactElement } from 'react'
import Link from 'next/link'
import {
  ArrowDownLeft,
  ArrowRightLeft,
  ArrowUpRight,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  FileSpreadsheet,
  Link2,
  Repeat2,
  SquareTerminal,
  UsersRound,
} from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import { formatVisualAmount } from '@safe-global/utils/utils/formatters'
import FiatValue from '@/components/common/FiatValue'
import TokenIcon from '@/components/common/TokenIcon'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useVisibleBalances } from '@/hooks/useVisibleBalances'
import { PAGE_MAIN_CLASS, Panel, Row, Section, usd, useSafeBalance } from './HomePages'
import { getQueuedForSafe, QueuePage } from './queue/QueuePage'
import { formatApy, useSafeHoldings } from './holdings'
import { COLUMN_SPLIT, ShareBar, Stat } from './StatCard'
import type { ShellPageKey } from './shellPages'
import type { Shell } from './useShell'

// Every figure here apart from the Safe's balance and signers is made up for the demo.

const TOP_ASSETS = 5

const PERIODS = [
  { key: '24h', label: '24h', change: 0.004, since: 'today' },
  { key: '7d', label: '7d', change: 0.017, since: 'this week' },
  { key: '30d', label: '30d', change: -0.023, since: 'this month' },
] as const
type PeriodKey = (typeof PERIODS)[number]['key']

// This month's flow: the Received and Sent rows in History below, at the swap's ETH price.
const MONTH_IN = 380_000
const MONTH_OUT = 12 * 3_160

const WHOLE_USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

const signed = (value: number): string => `${value < 0 ? '−' : '+'}${usd(Math.abs(value))}`

const RECENT_ACTIVITY = [
  { icon: ArrowUpRight, what: 'Sent 12 ETH to Exchange deposit', when: '2 days ago' },
  { icon: ArrowDownLeft, what: 'Received 380,000 USDC from Payroll vendor', when: '4 days ago' },
  { icon: Repeat2, what: 'Swapped 40 ETH for 126,400 USDC', when: '1 week ago' },
  { icon: UsersRound, what: 'Added a signer, now 3 of 5', when: '2 weeks ago' },
]

const RECENT_APPS = [
  { name: 'Transaction Builder', what: 'Batch transfers and contract calls', icon: SquareTerminal },
  { name: 'CoW Swap', what: 'Swap with MEV protection', icon: ArrowRightLeft },
  { name: 'WalletConnect', what: 'Connect to any dapp', icon: Link2 },
  { name: 'CSV Airdrop', what: 'Send to many addresses from a file', icon: FileSpreadsheet },
]

/** Cards in a two-column row grow to the taller one, and their rows share the extra height evenly. */
const STRETCH_PANEL = 'flex flex-1 flex-col'
const STRETCH_ROW = 'flex-1'

const hrefOf = (shell: Shell, key: ShellPageKey) => {
  const link = shell.getLink(key)
  return link.kind === 'pickSafe' ? undefined : link.href
}

const SeeAll = ({ href, label }: { href?: ReturnType<typeof hrefOf>; label: string }): ReactElement | null =>
  href ? (
    <Link href={href} className="text-xs text-muted-foreground hover:underline">
      {label}
    </Link>
  ) : null

/** The period switch leads the change line, so it sits under the balance's first digit. */
const PeriodSwitch = ({ value, onChange }: { value: PeriodKey; onChange: (key: PeriodKey) => void }): ReactElement => (
  <div role="group" aria-label="Change over" className="flex shrink-0 gap-0.5 rounded-md bg-muted p-0.5">
    {PERIODS.map(({ key, label }) => (
      <button
        key={key}
        type="button"
        aria-pressed={key === value}
        onClick={() => onChange(key)}
        className={cn(
          'h-5 cursor-pointer rounded-[4px] px-1.5 text-[11px] transition-colors',
          key === value
            ? 'bg-background font-medium text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        {label}
      </button>
    ))}
  </div>
)

/**
 * The Safe at a glance: its balance and how it moved, what it holds once the queue executes, how much of it earns and
 * this month's flow. Each column but the first has one action on its label row. Compact, so the queue stays in view.
 */
const BalanceCard = ({ shell }: { shell: Shell }): ReactElement => {
  const balance = useSafeBalance(shell)
  const [periodKey, setPeriodKey] = useState<PeriodKey>('7d')
  const period = PERIODS.find(({ key }) => key === periodKey) ?? PERIODS[1]
  const change = balance * period.change
  const queued = getQueuedForSafe(shell.pickedSafe?.name)
  const transactions = hrefOf(shell, 'transactions')
  const history = transactions && { ...transactions, query: { ...transactions.query, tab: 'history' } }
  const queuedText =
    queued.outflow > 0
      ? `${signed(-queued.outflow)} queued in ${queued.count} transaction${queued.count === 1 ? '' : 's'}`
      : `${queued.count} transaction${queued.count === 1 ? '' : 's'} queued`
  const flowText = `${usd(MONTH_IN)} in · ${usd(MONTH_OUT)} out`
  const holdings = useSafeHoldings(shell.pickedSafe)
  const earning = holdings.deposited
  const earningShare = balance ? earning / balance : 0
  const earn = hrefOf(shell, 'earn')

  return (
    <Panel className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
      <Stat
        label="Total balance"
        value={<FiatValue value={balance} precise />}
        testId="unified-safe-balance"
        caption={
          <>
            <PeriodSwitch value={periodKey} onChange={setPeriodKey} />
            <span className="truncate">
              <span className={cn('font-medium', change < 0 ? 'text-destructive' : 'text-success-strong')}>
                {signed(change)} ({Math.abs(period.change * 100).toFixed(1)}%)
              </span>{' '}
              {period.since}
            </span>
          </>
        }
      />

      <Stat
        label="After pending"
        action={
          queued.count > 0 &&
          transactions && (
            <Button
              size="2xs"
              variant="secondary"
              nativeButton={false}
              render={<Link href={transactions} aria-label={`Review pending transactions, ${queuedText}`} />}
            >
              Review pending
            </Button>
          )
        }
        value={WHOLE_USD.format(balance - queued.outflow)}
        className={COLUMN_SPLIT[1]}
        testId="unified-safe-queued"
        caption={<>{queued.count === 0 ? 'Nothing queued' : queuedText}</>}
      />

      <Stat
        label="Earning"
        action={
          earn && (
            <Button
              size="2xs"
              variant="secondary"
              nativeButton={false}
              render={<Link href={earn} aria-label="Deposit idle funds to earn" />}
            >
              Deposit
            </Button>
          )
        }
        value={
          <>
            {usd(earning)}{' '}
            <span className="text-sm font-normal text-muted-foreground">at {formatApy(holdings.apy)}</span>
          </>
        }
        className={COLUMN_SPLIT[2]}
        testId="unified-safe-earning"
        bar={<ShareBar share={earningShare} label="earning" />}
        caption={`${usd(balance - earning)} idle`}
      />

      <Stat
        label="This month"
        action={
          history && (
            <Button
              size="2xs"
              variant="secondary"
              nativeButton={false}
              render={<Link href={history} aria-label="See this month's transactions in History" />}
            >
              See history
            </Button>
          )
        }
        value={signed(MONTH_IN - MONTH_OUT)}
        className={COLUMN_SPLIT[3]}
        testId="unified-safe-month"
        caption={<>{flowText}</>}
      />
    </Panel>
  )
}

/** The Safe's tokens, biggest first. What earns is in the balance card above. */
const AssetsSection = (): ReactElement => {
  const { balances } = useVisibleBalances()
  const [isExpanded, setIsExpanded] = useState(false)
  const items = [...balances.items].sort((a, b) => Number(b.fiatBalance) - Number(a.fiatBalance))
  const shown = isExpanded ? items : items.slice(0, TOP_ASSETS)

  return (
    <Section
      title="Assets"
      count={items.length}
      action={
        items.length > TOP_ASSETS && (
          <button
            type="button"
            className="cursor-pointer text-xs text-muted-foreground hover:underline"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? 'Show fewer' : `See all ${items.length}`}
          </button>
        )
      }
    >
      <Panel className={STRETCH_PANEL}>
        {shown.map(({ tokenInfo, balance, fiatBalance }) => (
          <Row key={tokenInfo.address}>
            <TokenIcon logoUri={tokenInfo.logoUri} tokenSymbol={tokenInfo.symbol} size={24} />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{tokenInfo.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {formatVisualAmount(balance, tokenInfo.decimals)} {tokenInfo.symbol}
              </span>
            </div>
            <span className="text-sm font-medium">{usd(Number(fiatBalance))}</span>
          </Row>
        ))}
      </Panel>
    </Section>
  )
}

/** Signers, recovery and modules in one card, with the health checks that the old Settings tab hid. */
const SetupSection = ({ shell }: { shell: Shell }): ReactElement => {
  const { safe, safeLoaded } = useSafeInfo()
  const checks = [
    { ok: false, text: "1 signer hasn't signed in 90 days" },
    { ok: false, text: "Recovery isn't set up" },
    { ok: true, text: 'Contracts and modules are up to date' },
  ]
  return (
    <Section title="Setup" action={<SeeAll href={hrefOf(shell, 'settings')} label="Edit" />}>
      <Panel className={STRETCH_PANEL}>
        {safeLoaded && (
          <Row className={STRETCH_ROW}>
            <UsersRound className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="flex-1 text-sm">
              {safe.threshold} of {safe.owners.length} signers needed
            </span>
          </Row>
        )}
        {checks.map(({ ok, text }) => (
          <Row key={text} className={STRETCH_ROW}>
            {ok ? (
              <CircleCheck className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            ) : (
              <CircleAlert className="size-4 shrink-0 text-warning-strong" aria-hidden />
            )}
            <span className="text-sm">{text}</span>
          </Row>
        ))}
      </Panel>
    </Section>
  )
}

/**
 * One page for a Safe: its balance, what needs you, what it holds, how it's set up, what it executed and the apps
 * you use. Each section's full view is one click away.
 */
export const SafeOnePage = ({ shell }: { shell: Shell }): ReactElement => {
  const transactions = hrefOf(shell, 'transactions')
  const apps = hrefOf(shell, 'apps')
  return (
    // txPage gives the queue the same card as the Transactions page.
    <main className={cn(PAGE_MAIN_CLASS, css.txPage)} data-testid="unified-safe-one-page">
      <BalanceCard shell={shell} />

      <QueuePage
        key={shell.safe}
        safeName={shell.pickedSafe?.name}
        asSection={{ title: 'Needs you', limit: 5, seeAll: shell.isWorkspace ? transactions : undefined }}
      />

      <div className="grid gap-8 lg:grid-cols-2">
        <AssetsSection />
        <SetupSection shell={shell} />
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <Section
          title="History"
          action={
            <SeeAll
              href={transactions && { ...transactions, query: { ...transactions.query, tab: 'history' } }}
              label="See all"
            />
          }
        >
          <Panel className={STRETCH_PANEL}>
            {RECENT_ACTIVITY.map(({ icon: Icon, what, when }) => (
              <Row key={what} className={STRETCH_ROW}>
                <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-sm">{what}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{when}</span>
              </Row>
            ))}
          </Panel>
        </Section>

        <Section title="Apps" action={<SeeAll href={apps} label="Browse apps" />}>
          <Panel className={STRETCH_PANEL}>
            {RECENT_APPS.map(({ name, what, icon: Icon }) => (
              <Row key={name} className={cn(STRETCH_ROW, 'relative hover:bg-muted/50')}>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted">
                  <Icon className="size-3.5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm">
                  {apps ? (
                    // The name is the link; its overlay makes the whole row clickable.
                    <Link href={apps} className="font-medium after:absolute after:inset-0">
                      {name}
                    </Link>
                  ) : (
                    <span className="font-medium">{name}</span>
                  )}
                  <span className="text-muted-foreground"> · {what}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Row>
            ))}
          </Panel>
        </Section>
      </div>
    </main>
  )
}
