import type { ReactElement } from 'react'
import Link from 'next/link'
import { ArrowRight, Sparkles } from 'lucide-react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { cn } from '@safe-global/views/utils/cn'
import { getTrialStatus } from './fixtures'
import {
  isFreeView,
  isOnPlan,
  type PaidPlan,
  PLAN_NAMES,
  PLAN_RANK,
  SHELL_PAGES,
  type ShellPageKey,
} from './shellPages'
import type { Shell } from './useShell'
import shellCss from '../styles.module.css'

/** The Workspace features the callout lists, in the sidebar's order. */
const FEATURES: ShellPageKey[] = [
  'assets',
  'transactions',
  'earn',
  'addressBook',
  'activity',
  'policies',
  'security',
  'reports',
  'members',
  'safeAccounts',
]

/** Made up for the demo: what's on the way, from the prototype's open questions. */
const COMING_SOON = [
  { name: 'Workspace history', what: 'Every executed transaction across your Safes' },
  { name: 'Recurring deposits', what: 'Top up a vault on a schedule your signers approve' },
  { name: 'Safe MCP', what: 'Ask an AI assistant about your Safes, read-only' },
]

const LINK_CLASS =
  'group/feature inline-flex w-fit items-center gap-1 rounded-sm text-sm text-foreground outline-hidden hover:underline focus-visible:ring-2 focus-visible:ring-ring'

/** "A, B and C". */
const listOf = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : (items[0] ?? '')

const labelOf = (key: ShellPageKey) => SHELL_PAGES[key].workspaceLabel ?? SHELL_PAGES[key].label

/**
 * The Workspace's plan at the end of Home: what's on it (each a link into the page), a quiet line on what the next
 * plan adds, and what's coming soon.
 */
export const PlanCallout = ({ shell }: { shell: Shell }): ReactElement | null => {
  if (!shell.isWorkspace) return null
  const { summary } = shell.workspace
  const trial = getTrialStatus(shell.scenario)
  const included = FEATURES.filter(
    (key) => isOnPlan(SHELL_PAGES[key], shell.context) || isFreeView(SHELL_PAGES[key], shell.context),
  )
  const locked = FEATURES.filter((key) => !isOnPlan(SHELL_PAGES[key], shell.context))
  const nextPlan = locked
    .map((key) => SHELL_PAGES[key].plan)
    .filter((plan): plan is PaidPlan => !!plan)
    .sort((a, b) => PLAN_RANK[a] - PLAN_RANK[b])[0]
  // A page with a Free version is already listed, so the next plan adds its full version.
  const nextKeys = locked.filter((key) => SHELL_PAGES[key].plan === nextPlan)
  const fuller = nextKeys.filter((key) => isFreeView(SHELL_PAGES[key], shell.context)).map(labelOf)
  const unlocks = [
    ...nextKeys.filter((key) => !isFreeView(SHELL_PAGES[key], shell.context)).map(labelOf),
    ...(fuller.length ? [`the full ${listOf(fuller)}`] : []),
  ]
  // Business has every page, so the prompt names what only Enterprise adds (made up for the demo).
  const upgrade = nextPlan
    ? `${PLAN_NAMES[nextPlan]} adds ${listOf(unlocks)}`
    : shell.scenario.tier !== 'enterprise'
      ? 'Enterprise adds SSO, custom roles and audit exports'
      : undefined
  const planLink = shell.getLink('plan')
  const planHref = planLink.kind === 'pickSafe' ? undefined : planLink.href

  return (
    <section
      className={cn(
        'grid gap-6 rounded-xl border border-border bg-background p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1.2fr)]',
        shellCss.surfaceCard,
      )}
      aria-label="Your plan"
    >
      <div className="flex flex-col gap-2" data-testid="unified-plan-callout">
        <span className="text-xs text-muted-foreground">Your plan</span>
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-lg font-semibold">{summary.badge}</span>
          {trial && (
            <Badge variant="mint" size="sm">
              Trial, {trial.daysLeft} days left
            </Badge>
          )}
        </span>
        <span className="text-xs text-muted-foreground">{summary.detail}</span>
        {planHref && (
          <Link href={planHref} className={`${LINK_CLASS} mt-auto text-muted-foreground`}>
            Compare plans
            <ArrowRight className="size-3.5 transition-transform group-hover/feature:translate-x-0.5" aria-hidden />
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <span className="text-xs text-muted-foreground">Included</span>
        <ul className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
          {included.map((key) => {
            const link = shell.getLink(key)
            return (
              <li key={key}>
                {link.kind === 'pickSafe' ? (
                  <span className="text-sm">{labelOf(key)}</span>
                ) : (
                  <Link href={link.href} className={LINK_CLASS}>
                    {labelOf(key)}
                    <ArrowRight
                      className="size-3.5 text-muted-foreground transition-transform group-hover/feature:translate-x-0.5"
                      aria-hidden
                    />
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
        {upgrade && planHref && (
          <Link
            href={planHref}
            className={`${LINK_CLASS} mt-1 text-xs text-muted-foreground`}
            data-testid="unified-plan-upgrade"
          >
            <Sparkles className="size-3.5" aria-hidden />
            {upgrade}
            <ArrowRight className="size-3.5 transition-transform group-hover/feature:translate-x-0.5" aria-hidden />
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <span className="text-xs text-muted-foreground">Coming soon</span>
        <ul className="flex flex-col gap-2.5">
          {COMING_SOON.map(({ name, what }) => (
            <li key={name} className="flex flex-col gap-0.5">
              <span className="flex items-center gap-2 text-sm">
                {name}
                <Badge variant="subtle" size="sm">
                  Soon
                </Badge>
              </span>
              <span className="text-xs text-muted-foreground">{what}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
