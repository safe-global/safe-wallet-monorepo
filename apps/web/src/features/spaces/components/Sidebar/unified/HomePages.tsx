import type { ReactElement, ReactNode } from 'react'
import Link from 'next/link'
import {
  ArrowDownLeft,
  ArrowUpRight,
  CircleAlert,
  CircleCheck,
  Clock,
  KeyRound,
  PiggyBank,
  Repeat2,
  ShieldOff,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { cn } from '@safe-global/views/utils/cn'
import shellCss from '../styles.module.css'
import { useVisibleBalances } from '@/hooks/useVisibleBalances'
import { AppRoutes } from '@/config/routes'
import {
  getSafeAddress,
  getSafeSwitcherDetails,
  getTrialStatus,
  MOCK_SPACE_ID,
  shortAddress,
  type MockSafe,
} from './fixtures'
import { SafeTags } from './SafeHeader'
import { getShellLink, isOnPlan, PLAN_NAMES, SHELL_PAGES, type ShellPageKey } from './shellPages'
import { isSafeInPage } from './scenario'
import type { Shell } from './useShell'

// Every figure, name and date on these pages is made up for the demo.

/** Every page in the shell: the same column, so its title sits level with the Workspace row in the sidebar. */
export const PAGE_MAIN_CLASS = cn(
  'mx-auto flex w-full max-w-[1440px] flex-col gap-8 px-6 pt-6 pb-6 md:px-10 md:pt-8 md:pb-10',
  shellCss.pageMain,
)

export const usd = (value: number): string =>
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

export const Section = ({
  title,
  count,
  description,
  action,
  children,
}: {
  title: string
  /** Beside the title, as Needs you shows its count, so every header stays one line. */
  count?: number
  description?: string
  action?: ReactNode
  children: ReactNode
}): ReactElement => (
  <section className="flex flex-col gap-3">
    <div className="flex items-end justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="flex items-baseline gap-1.5 text-sm font-semibold">
          {title}
          {count !== undefined && <span className="text-xs font-normal text-muted-foreground">{count}</span>}
        </h2>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
    {children}
  </section>
)

export const Panel = ({ className, children }: { className?: string; children: ReactNode }): ReactElement => (
  <div className={cn('rounded-xl border border-border bg-background', shellCss.surfaceCard, className)}>{children}</div>
)

export const Row = ({ children, className }: { children: ReactNode; className?: string }): ReactElement => (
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

export const SafeAvatar = ({ safe }: { safe: MockSafe }): ReactElement => (
  <span className="shrink-0">
    <Identicon address={getSafeAddress(safe.safe)} size={24} />
  </span>
)

/** The plan a link needs, when the open Workspace isn't on it: the same tag the sidebar shows. */
const PlanTag = ({ shell, page }: { shell: Shell; page: ShellPageKey }): ReactElement | null => {
  const { plan } = SHELL_PAGES[page]
  if (!plan || isOnPlan(SHELL_PAGES[page], shell.context)) return null
  return <span className={shellCss.planTag}>{PLAN_NAMES[plan]}</span>
}

const InsightAction = ({
  shell,
  page,
  label,
}: {
  shell: Shell
  page: ShellPageKey
  label: string
}): ReactElement | null => {
  const href = hrefOf(shell, page)
  if (!href) return null
  return (
    <span className="flex items-center gap-2 self-start">
      <Button size="2xs" variant="secondary" nativeButton={false} render={<Link href={href} />}>
        {label}
      </Button>
      <PlanTag shell={shell} page={page} />
    </span>
  )
}

/** Free: what waits for the user's signature, one row per Safe, into that Safe's own queue. Safe pages stay free. */
const WaitingBySafe = ({ shell }: { shell: Shell }): ReactElement => {
  const waiting = shell.workspace.safes
    .map((safe) => ({ safe, count: getSafeSwitcherDetails(safe, false).pending }))
    .filter(({ count }) => count > 0)

  return (
    <Section
      title="Waiting for your signature"
      description="In each Safe's own queue."
      action={<PlanTag shell={shell} page="transactions" />}
    >
      <Panel>
        {waiting.map(({ safe, count }) => (
          <Row key={safe.safe}>
            <SafeAvatar safe={safe} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{safe.name}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{count} to sign</span>
            <Button
              size="2xs"
              variant="outline"
              nativeButton={false}
              render={
                <Link
                  href={{
                    pathname: AppRoutes.transactions.queue,
                    query: { safe: safe.safe, spaceId: MOCK_SPACE_ID },
                  }}
                />
              }
            >
              Open queue
            </Button>
          </Row>
        ))}
      </Panel>
    </Section>
  )
}

/** Made up: members per Workspace, for the overview's tags. */
const MEMBERS_ON_PRO = 4

/** The overview's facts: plan, trial, Safes, members, networks and value, as the Safe Overview tags its Safe. */
const WorkspaceTags = ({ shell }: { shell: Shell }): ReactElement => {
  const { safes, summary } = shell.workspace
  const trial = getTrialStatus(shell.scenario)
  const networks = new Set(safes.flatMap((safe) => getSafeSwitcherDetails(safe, false).chainIds)).size
  const total = safes.reduce((sum, safe) => sum + (Number.isFinite(safe.balance) ? safe.balance : 0), 0)
  const tags = [
    summary.badge,
    trial && trial.stage !== 'ended' ? `Trial, ${trial.daysLeft} days left` : undefined,
    `${safes.length} ${safes.length === 1 ? 'Safe' : 'Safes'}`,
    `${shell.hasPro ? MEMBERS_ON_PRO : 1} ${shell.hasPro ? 'members' : 'member'}`,
    `${networks} ${networks === 1 ? 'network' : 'networks'}`,
    usd(total),
  ].filter((tag): tag is string => !!tag)

  return (
    <div className="flex flex-wrap items-center gap-1.5" data-testid="unified-workspace-tags">
      {tags.map((tag) => (
        <Badge key={tag} variant="outline" size="sm">
          {tag}
        </Badge>
      ))}
    </div>
  )
}

/**
 * Workspace Home: only what no other page shows, from looking across Safes and at your own role.
 * The insights are the ones today's data can compute (owners, threshold, balances, recovery); they're free on every
 * plan, and only the follow-up actions need a paid plan.
 */
export const WorkspaceHome = ({ shell }: { shell: Shell }): ReactElement => {
  const safes = shell.workspace.safes
  const [first, second = first, third = first] = safes
  const transactions = hrefOf(shell, 'transactions')
  const isOnStarter = isOnPlan(SHELL_PAGES.transactions, shell.context)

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
    <main className={PAGE_MAIN_CLASS} data-testid="unified-workspace-home">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">{shell.workspace.name}</h1>
        <WorkspaceTags shell={shell} />
      </header>

      {/* With no sidebar, the account list is the way into each Safe. */}
      {!shell.isWorkspace && isSafeInPage(shell.scenario) && (
        <Section title="Your Safes">
          <Panel>
            {safes.map((safe) => {
              const link = getShellLink('overview', { ...shell.context, safe: safe.safe })
              return (
                <Row key={safe.safe}>
                  <SafeAvatar safe={safe} />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium">{safe.name}</span>
                    <span className="truncate text-xs text-muted-foreground">{shortAddress(safe.safe)}</span>
                  </div>
                  {link.kind !== 'pickSafe' && (
                    <Button size="2xs" variant="outline" nativeButton={false} render={<Link href={link.href} />}>
                      Open
                    </Button>
                  )}
                </Row>
              )
            })}
          </Panel>
        </Section>
      )}

      {isOnStarter ? (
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
      ) : (
        <WaitingBySafe shell={shell} />
      )}

      <Section title="Insights">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              icon: CircleAlert,
              title: '71% in one Safe',
              text: `Most of your value sits in ${first.name}.`,
              action: undefined,
            },
            {
              icon: KeyRound,
              title: `One signer on ${Math.max(safes.length - 1, 1)} Safes`,
              text: 'If that key is lost, those Safes stall together.',
              action: { page: 'security' as const, label: 'Review' },
            },
            {
              icon: ShieldOff,
              title: `No recovery on ${second.name}`,
              text: 'Nobody can step in if its signers lose access.',
              action: { page: 'policies' as const, label: 'Set up' },
            },
            {
              icon: PiggyBank,
              title: `${usd(3_400_000)} in stablecoins`,
              text: 'Held across your Safes, not deposited anywhere.',
              action: { page: 'earn' as const, label: 'Deposit' },
            },
          ].map(({ icon: Icon, title, text, action }) => (
            <Panel key={title} className="flex flex-col gap-2 p-4">
              <Icon className="size-4 text-muted-foreground" aria-hidden />
              <span className="text-sm font-semibold">{title}</span>
              <span className="text-xs text-muted-foreground">{text}</span>
              {action && <InsightAction shell={shell} page={action.page} label={action.label} />}
            </Panel>
          ))}
        </div>
      </Section>

      <Section title="Signer health">
        <Panel>
          {[
            { text: `One signer is on ${Math.max(safes.length - 1, 1)} of ${safes.length} Safes`, critical: true },
            { text: `${third.name} needs only 1 of 3 signatures`, critical: true },
            { text: `${second.name} has no recovery set up`, critical: false },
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
        <InsightAction shell={shell} page="policies" label="Fix it" />
      </Panel>
    </main>
  )
}

/** Safe Overview: one account at a glance, with what to do next. */
/** The open Safe's total: its real balance where it has one, else its mock balance, as the sidebar's Safe card shows it. */
export const useSafeBalance = (shell: Shell): number => {
  const safe = shell.pickedSafe
  const { balances } = useVisibleBalances()
  return Number(balances.fiatTotal) || (safe && Number.isFinite(safe.balance) ? safe.balance : 0)
}

export const SafeOverview = ({ shell }: { shell: Shell }): ReactElement => {
  const safe = shell.pickedSafe
  const balance = useSafeBalance(shell)
  const swap = hrefOf(shell, 'swap')
  const treasury = hrefOf(shell, 'earn')
  const transactions = hrefOf(shell, 'transactions')

  return (
    <main className={PAGE_MAIN_CLASS} data-testid="unified-safe-overview">
      {/* With the Safe's pages in the page, the Safe header above it already names the Safe. */}
      {!isSafeInPage(shell.scenario) && (
        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold">{safe?.name ?? 'Overview'}</h1>
          {safe && <SafeTags />}
        </header>
      )}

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
