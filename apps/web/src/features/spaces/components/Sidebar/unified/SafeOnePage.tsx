import { useState, type ReactElement } from 'react'
import Link from 'next/link'
import {
  ArrowDownLeft,
  ArrowRightLeft,
  ArrowUpRight,
  CircleAlert,
  CircleCheck,
  LayoutGrid,
  PiggyBank,
  Repeat2,
  UsersRound,
} from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import { formatVisualAmount } from '@safe-global/utils/utils/formatters'
import TokenIcon from '@/components/common/TokenIcon'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useVisibleBalances } from '@/hooks/useVisibleBalances'
import { PAGE_MAIN_CLASS, Panel, Row, Section, usd } from './HomePages'
import { QueuePage } from './queue/QueuePage'
import type { ShellPageKey } from './shellPages'
import type { Shell } from './useShell'

// Every figure here apart from the Safe's balance and signers is made up for the demo.

const TOP_ASSETS = 5

const RECENT_ACTIVITY = [
  { icon: ArrowUpRight, what: 'Sent 12 ETH to Exchange deposit', when: '2 days ago' },
  { icon: ArrowDownLeft, what: 'Received 380,000 USDC from Payroll vendor', when: '4 days ago' },
  { icon: Repeat2, what: 'Swapped 40 ETH for 126,400 USDC', when: '1 week ago' },
  { icon: UsersRound, what: 'Added a signer, now 3 of 5', when: '2 weeks ago' },
]

const RECENT_APPS = ['Transaction Builder', 'CoW Swap', 'WalletConnect']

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

/** The Safe's tokens, biggest first, with what's deposited to earn underneath. */
const AssetsSection = ({ shell }: { shell: Shell }): ReactElement => {
  const { balances } = useVisibleBalances()
  const [isExpanded, setIsExpanded] = useState(false)
  const items = [...balances.items].sort((a, b) => Number(b.fiatBalance) - Number(a.fiatBalance))
  const shown = isExpanded ? items : items.slice(0, TOP_ASSETS)
  const total = Number(balances.fiatTotal)
  const earn = hrefOf(shell, 'earn')

  return (
    <Section
      title="Assets"
      description={Number.isFinite(total) ? `${usd(total)} across ${items.length} tokens` : undefined}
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
      <Panel>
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
        <Row>
          <PiggyBank className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="flex-1 text-sm">
            <span className="font-medium">{usd(total * 0.42)}</span> earning 4.1%
            <span className="text-muted-foreground"> · {usd(total * 0.58)} idle</span>
          </span>
          {earn && (
            <Button size="2xs" variant="secondary" nativeButton={false} render={<Link href={earn} />}>
              Deposit
            </Button>
          )}
        </Row>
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
      <Panel>
        {safeLoaded && (
          <Row>
            <UsersRound className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="flex-1 text-sm">
              {safe.threshold} of {safe.owners.length} signers needed
            </span>
          </Row>
        )}
        {checks.map(({ ok, text }) => (
          <Row key={text}>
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
 * One page for a Safe: what needs you, what it holds, how it's set up, what it executed and the apps you use. Verbs live
 * in the Safe header above it, and each section's full view is one click away.
 */
export const SafeOnePage = ({ shell }: { shell: Shell }): ReactElement => {
  const transactions = hrefOf(shell, 'transactions')
  return (
    // txPage gives the queue the same card as the Transactions page.
    <main className={cn(PAGE_MAIN_CLASS, css.txPage)} data-testid="unified-safe-one-page">
      <QueuePage
        key={shell.safe}
        safeName={shell.pickedSafe?.name}
        asSection={{ title: 'Needs you', limit: 5, seeAll: shell.isWorkspace ? transactions : undefined }}
      />

      <div className="grid gap-8 lg:grid-cols-2">
        <AssetsSection shell={shell} />
        <SetupSection shell={shell} />
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <Section
          title="Activity"
          action={
            <SeeAll
              href={transactions && { ...transactions, query: { ...transactions.query, tab: 'history' } }}
              label="See all"
            />
          }
        >
          <Panel>
            {RECENT_ACTIVITY.map(({ icon: Icon, what, when }) => (
              <Row key={what}>
                <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-sm">{what}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{when}</span>
              </Row>
            ))}
          </Panel>
        </Section>

        <Section title="Apps" action={<SeeAll href={hrefOf(shell, 'apps')} label="Browse apps" />}>
          <div className="grid grid-cols-3 gap-3">
            {RECENT_APPS.map((name) => (
              <Panel key={name} className="flex flex-col items-start gap-3 p-4">
                <span className="flex size-8 items-center justify-center rounded-lg bg-muted">
                  {name === 'CoW Swap' ? (
                    <ArrowRightLeft className="size-4" aria-hidden />
                  ) : (
                    <LayoutGrid className="size-4" aria-hidden />
                  )}
                </span>
                <span className="text-sm font-medium">{name}</span>
              </Panel>
            ))}
          </div>
        </Section>
      </div>
    </main>
  )
}
