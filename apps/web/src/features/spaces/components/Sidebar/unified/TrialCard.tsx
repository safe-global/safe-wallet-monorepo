import { useState, type ReactElement } from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import { SidebarDeveloperGroup } from '../variants/SidebarDeveloperGroup/SidebarDeveloperGroup'
import { formatSafeCount, getTrialStatus, TRIAL_LENGTH, type TrialStage } from './fixtures'
import { useShell, type Shell } from './useShell'

type CardStage = Exclude<TrialStage, 'line'>

const URGENT: TrialStage[] = ['warning', 'lastDay']

const getTitle = (stage: CardStage, daysLeft: number, tierName: string): string =>
  ({
    card: `${daysLeft} days left in your ${tierName} trial`,
    warning: `${daysLeft} days left in your ${tierName} trial`,
    lastDay: `Your ${tierName} trial ends today`,
    ended: `Your ${tierName} trial has ended`,
  })[stage]

/** Made up: what this Workspace has set up, so the card says what upgrading keeps. */
const getBody = (stage: CardStage, safeCount: number): string =>
  ({
    card: `You've set 3 policies across ${formatSafeCount(Math.min(safeCount, 4))}.`,
    warning: 'Upgrade to keep Monitor and team access.',
    lastDay: 'Upgrade to keep Monitor and team access.',
    ended: 'Your Workspace data is kept for 90 days.',
  })[stage]

/** The trial at the foot of the sidebar. It grows from one line to a card, and turns amber in the last 3 days. */
export const TrialCard = ({ shell }: { shell: Shell }): ReactElement | null => {
  const [isFolded, setIsFolded] = useState(false)
  const trial = getTrialStatus(shell.scenario)
  const planLink = shell.getLink('plan')
  if (!trial || planLink.kind === 'pickSafe') return null

  const { stage, daysLeft, tierName } = trial
  const isAdmin = shell.role === 'admin'
  const href = planLink.href

  if (stage === 'line' || (stage === 'card' && isFolded)) {
    return (
      <div
        className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden"
        data-testid="unified-trial-line"
      >
        <span className="truncate">Trial · {daysLeft} days left</span>
        {isAdmin && (
          <Link href={href} className="shrink-0 font-medium text-foreground hover:underline">
            Upgrade
          </Link>
        )}
      </div>
    )
  }

  const isUrgent = URGENT.includes(stage)
  const hasProgress = stage !== 'ended'

  return (
    <section
      aria-label="Trial"
      className={cn(
        'relative flex flex-col gap-2 rounded-lg border p-3 text-xs group-data-[collapsible=icon]:hidden',
        'border-border bg-background',
      )}
      data-testid={`unified-trial-card-${stage}`}
    >
      {stage === 'card' && (
        <button
          type="button"
          className="absolute top-2 right-2 cursor-pointer rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
          aria-label="Show less"
          onClick={() => setIsFolded(true)}
        >
          <X className="size-3.5" aria-hidden />
        </button>
      )}
      <p className="pr-5 text-sm font-semibold">{getTitle(stage, daysLeft, tierName)}</p>
      {hasProgress && (
        <div className="h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div
            className={cn('h-full rounded-full', isUrgent ? 'bg-warning-strong' : 'bg-green-500')}
            style={{ width: `${((TRIAL_LENGTH - daysLeft) / TRIAL_LENGTH) * 100}%` }}
          />
        </div>
      )}
      <p className="text-muted-foreground">{getBody(stage, shell.workspace.safes.length)}</p>
      {isAdmin ? (
        <div className="flex items-center gap-3">
          <Button size="sm" nativeButton={false} render={<Link href={href} />} data-testid="unified-trial-upgrade">
            Upgrade
          </Button>
          {stage === 'lastDay' && (
            <Link href={href} className="text-muted-foreground hover:underline">
              Compare plans
            </Link>
          )}
        </div>
      ) : (
        <p className="font-medium">Ask an admin to upgrade.</p>
      )}
    </section>
  )
}

/** The top of the sidebar footer: the trial, then the Developer group, both outside the scrolling list. */
export const ShellFooterTop = (): ReactElement => {
  const shell = useShell()
  return (
    <div className={cn('flex flex-col gap-2', shell.scenario.sidebarStyle === 'refined' && css.refined)}>
      <TrialCard shell={shell} />
      <SidebarDeveloperGroup />
    </div>
  )
}
