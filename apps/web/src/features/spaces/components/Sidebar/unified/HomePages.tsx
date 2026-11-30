import type { ReactElement, ReactNode } from 'react'
import Link from 'next/link'
import {
  ArrowDownLeft,
  ArrowUpRight,
  CircleAlert,
  CircleCheck,
  Clock,
  KeyRound,
  Lock,
  PiggyBank,
  Repeat2,
  Sparkles,
  TrendingDown,
  Users,
  Wallet,
} from 'lucide-react'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { cn } from '@safe-global/views/utils/cn'
import shellCss from '../styles.module.css'
import { useCurrentChain } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useVisibleBalances } from '@/hooks/useVisibleBalances'
import { formatSafeAddress, getSafeAddress, type MockSafe } from './fixtures'
import type { ShellPageKey } from './shellPages'
import type { Shell } from './useShell'

// Every figure, name and date on these pages is made up for the demo.

const usd = (value: number): string =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value)

const hrefOf = (shell: Shell, key: ShellPageKey) => {
  const link = shell.getLink(key)
  return link.kind === 'pickSafe' ? undefined : link.href
}

const Section = ({
  title,
  description,
  action,
  children,
}: {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
}): ReactElement => (
  <section className="flex flex-col gap-3">
    <div className="flex items-end justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-sm font-semibold">{title}</h2>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
    {children}
  </section>
)

const Panel = ({ className, children }: { className?: string; children: ReactNode }): ReactElement => (
  <div className={cn('rounded-xl border border-border bg-background', shellCss.surfaceCard, className)}>{children}</div>
)

const Row = ({ children, className }: { children: ReactNode; className?: string }): ReactElement => (
  <div
    className={cn(
      'flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0',
      shellCss.surfaceRow,
      className,
    )}
  >
    {children}
  </div>
)

const SafeAvatar = ({ safe }: { safe: MockSafe }): ReactElement => (
  <span className="shrink-0">
    <Identicon address={getSafeAddress(safe.safe)} size={24} />
  </span>
)

/** Pro insights on a plan without them: shown faded, with one way in. */
const Locked = ({ shell, children }: { shell: Shell; children: ReactNode }): ReactElement => {
  if (shell.hasPro) return <>{children}</>
  const plan = hrefOf(shell, 'plan')
  return (
    <div className="relative">
      <div className="pointer-events-none select-none opacity-40 blur-[1.5px]" aria-hidden>
        {children}
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-background px-5 py-4 text-center shadow-lg">
          <Lock className="size-4 text-muted-foreground" aria-hidden />
          <p className="text-sm font-semibold">Insights come with Pro</p>
          <p className="max-w-60 text-xs text-muted-foreground">
            See idle cash, runway and signer risk across your Safes.
          </p>
          {plan && (
            <Button size="2xs" nativeButton={false} render={<Link href={plan} />}>
              Compare plans
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

/** Workspace Home: only what no other page shows, from looking across Safes, across time and at your own role. */
export const WorkspaceHome = ({ shell }: { shell: Shell }): ReactElement => {
  const safes = shell.workspace.safes
  const [first, second = first, third = first] = safes
  const transactions = hrefOf(shell, 'transactions')
  const treasury = hrefOf(shell, 'earn')
  const policies = hrefOf(shell, 'policies')

  const yourTurn = [
    {
      safe: first,
      what: 'Send 25,000 USDC to a payroll vendor',
      why: 'Your signature completes 2 of 3',
      waiting: '2 days',
    },
    { safe: second, what: 'Add a signer', why: 'You are the last signer left', waiting: '5 hours' },
    { safe: third, what: 'Swap 40 ETH to USDC', why: 'Your signature completes 3 of 5', waiting: '40 minutes' },
  ]

  return (
    <main
      className="mx-auto flex w-full max-w-[1440px] flex-col gap-8 p-6 md:p-10"
      data-testid="unified-workspace-home"
    >
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Home</h1>
        <p className="text-sm text-muted-foreground">
          What needs you across {shell.workspace.name}, and what to do next.
        </p>
      </header>

      <div className="grid gap-8 xl:grid-cols-2">
        <Section
          title="Ready to sign"
          action={
            <Button size="2xs" variant="secondary">
              Sign all 3
            </Button>
          }
        >
          <Panel>
            {yourTurn.map((item) => (
              <Row key={item.what}>
                <SafeAvatar safe={item.safe} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium">{item.what}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {item.safe.name} · {item.why}
                  </span>
                </div>
                <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="size-3.5" aria-hidden />
                  {item.waiting}
                </span>
                {transactions && (
                  <Button size="2xs" variant="outline" nativeButton={false} render={<Link href={transactions} />}>
                    Review
                  </Button>
                )}
              </Row>
            ))}
          </Panel>
        </Section>

        <Section title="Recent activity">
          <Panel>
            {[
              { icon: ArrowUpRight, text: `4 transactions executed, ${usd(1_240_000)} out` },
              { icon: Users, text: 'A new member joined: finance lead' },
              { icon: KeyRound, text: `${second.name} now needs 3 of 5 signatures` },
              { icon: ArrowDownLeft, text: `${usd(380_000)} received into ${first.name}` },
            ].map(({ icon: Icon, text }) => (
              <Row key={text}>
                <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="text-sm">{text}</span>
              </Row>
            ))}
          </Panel>
        </Section>
      </div>

      <Locked shell={shell}>
        <div className="flex flex-col gap-8">
          <Section title="Insights">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  icon: PiggyBank,
                  title: `${usd(3_400_000)} idle`,
                  text: "Stablecoins that haven't moved in 60 days.",
                  action: treasury && { label: 'Deposit', href: treasury },
                },
                {
                  icon: CircleAlert,
                  title: '71% in one Safe',
                  text: `Most of your value sits in ${first.name}.`,
                },
                { icon: Clock, title: 'About 22 months of runway', text: `Monthly outflow averages ${usd(410_000)}.` },
                { icon: TrendingDown, title: 'Outflows 3× higher', text: 'This week, against the 90-day average.' },
              ].map(({ icon: Icon, title, text, action }) => (
                <Panel key={title} className="flex flex-col gap-2 p-4">
                  <Icon className="size-4 text-muted-foreground" aria-hidden />
                  <span className="text-sm font-semibold">{title}</span>
                  <span className="text-xs text-muted-foreground">{text}</span>
                  {action && (
                    <Button
                      size="2xs"
                      variant="secondary"
                      className="self-start"
                      nativeButton={false}
                      render={<Link href={action.href} />}
                    >
                      {action.label}
                    </Button>
                  )}
                </Panel>
              ))}
            </div>
          </Section>

          <Section title="Signer health">
            <Panel>
              {[
                { text: `One signer is on ${Math.max(safes.length - 1, 1)} of ${safes.length} Safes`, critical: true },
                { text: `${third.name} needs only 1 of 3 signatures`, critical: true },
                { text: "2 signers haven't signed in 90 days", critical: false },
                { text: 'Reaching the threshold takes 2.4 days on average', critical: false },
              ].map(({ text, critical }) => (
                <Row key={text}>
                  <span
                    className={cn(
                      'size-2 shrink-0 rounded-full',
                      critical ? 'bg-warning-strong' : 'bg-muted-foreground/40',
                    )}
                    aria-hidden
                  />
                  <span className="text-sm">{text}</span>
                </Row>
              ))}
            </Panel>
          </Section>

          <Panel className="flex items-center gap-4 p-4">
            <Sparkles className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-semibold">Next step: require 2 of 3 on {third.name}</span>
              <span className="text-xs text-muted-foreground">Today one key can move its funds.</span>
            </div>
            {policies && (
              <Button size="2xs" nativeButton={false} render={<Link href={policies} />}>
                Fix it
              </Button>
            )}
          </Panel>
        </div>
      </Locked>
    </main>
  )
}

/** Safe Overview: one account at a glance, with what to do next. */
export const SafeOverview = ({ shell }: { shell: Shell }): ReactElement => {
  const safe = shell.pickedSafe
  // The same total as the Safe card in the sidebar, so the two never disagree.
  const { balances } = useVisibleBalances()
  const { safe: safeInfo, safeLoaded } = useSafeInfo()
  const chain = useCurrentChain()
  const balance = Number(balances.fiatTotal) || (safe && Number.isFinite(safe.balance) ? safe.balance : 0)
  const swap = hrefOf(shell, 'swap')
  const treasury = hrefOf(shell, 'earn')
  const transactions = hrefOf(shell, 'transactions')

  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-8 p-6 md:p-10" data-testid="unified-safe-overview">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Overview</h1>
        {safe && (
          <div className="flex flex-wrap items-center gap-1.5" data-testid="unified-overview-tags">
            <Badge variant="outline" size="sm" className="font-mono">
              {formatSafeAddress(safe.safe)}
            </Badge>
            {chain && (
              <Badge variant="outline" size="sm">
                {chain.chainName}
              </Badge>
            )}
            {safeLoaded && (
              <>
                <Badge variant="outline" size="sm">
                  {safeInfo.threshold}/{safeInfo.owners.length} signers
                </Badge>
                {safeInfo.version && (
                  <Badge variant="outline" size="sm">
                    Safe {safeInfo.version}
                  </Badge>
                )}
              </>
            )}
          </div>
        )}
      </header>

      <Panel className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Total balance</span>
          <span className="text-3xl font-semibold tracking-tight">{usd(balance)}</span>
        </div>
        <div className="flex gap-2">
          <Button size="sm">
            <ArrowUpRight aria-hidden />
            Send
          </Button>
          <Button size="sm" variant="secondary">
            <ArrowDownLeft aria-hidden />
            Receive
          </Button>
          {swap && (
            <Button size="sm" variant="secondary" nativeButton={false} render={<Link href={swap} />}>
              <Repeat2 aria-hidden />
              Swap
            </Button>
          )}
        </div>
      </Panel>

      <div className="grid gap-8 md:grid-cols-2">
        <Section title="Health">
          <Panel>
            {[
              { ok: false, text: "1 signer hasn't signed in 90 days" },
              { ok: false, text: "Recovery isn't set up" },
              { ok: true, text: 'Contracts and modules are up to date' },
            ].map(({ ok, text }) => (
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

        <Section title="Earning">
          <Panel className="flex flex-col gap-3 p-4">
            <div className="flex h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
              <div className="h-full w-[42%] bg-green-500" />
            </div>
            <div className="flex justify-between text-xs">
              <span>
                <span className="font-semibold">{usd(balance * 0.42)}</span> earning 4.1%
              </span>
              <span className="text-muted-foreground">{usd(balance * 0.58)} idle</span>
            </div>
            {treasury && (
              <Button
                size="2xs"
                variant="secondary"
                className="self-start"
                nativeButton={false}
                render={<Link href={treasury} />}
              >
                Deposit idle funds
              </Button>
            )}
          </Panel>
        </Section>
      </div>

      <div className="grid gap-8 xl:grid-cols-2">
        <Section title="Cash flow, 30 days">
          <Panel>
            <Row>
              <ArrowDownLeft className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="flex-1 text-sm">In</span>
              <span className="text-sm font-medium">{usd(420_000)}</span>
            </Row>
            <Row>
              <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="flex-1 text-sm">Out</span>
              <span className="text-sm font-medium">{usd(380_000)}</span>
            </Row>
            <Row className="text-xs text-muted-foreground">
              <Wallet className="size-4 shrink-0" aria-hidden />
              <span className="flex-1">Top counterparties: payroll vendor, exchange deposit, grant recipient</span>
            </Row>
          </Panel>
        </Section>

        <Section
          title="Pending"
          action={
            transactions && (
              <Link href={transactions} className="text-xs text-muted-foreground hover:underline">
                View all
              </Link>
            )
          }
        >
          <Panel>
            {[
              { what: 'Send 25,000 USDC to a payroll vendor', status: '2 of 3 signed' },
              { what: 'Change threshold to 3 of 5', status: '1 of 3 signed' },
            ].map(({ what, status }) => (
              <Row key={what}>
                <span className="min-w-0 flex-1 truncate text-sm">{what}</span>
                <Badge variant="secondary" size="sm">
                  {status}
                </Badge>
              </Row>
            ))}
          </Panel>
        </Section>
      </div>
    </main>
  )
}
