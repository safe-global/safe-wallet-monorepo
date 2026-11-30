import { useState, type ReactElement } from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import { SidebarDeveloperGroup } from '../variants/SidebarDeveloperGroup/SidebarDeveloperGroup'
import { formatSafeCount, getTrialStatus, TRIAL_LENGTH, type TrialStage } from './fixtures'
import { useIsBelowMd } from '@/hooks/useMediaQuery'
import { useShell, type Shell } from './useShell'
import { FreeCard } from './FreeCard'

const URGENT: TrialStage[] = ['warning', 'lastDay']

const getTitle = (stage: TrialStage, daysLeft: number, tierName: string): string =>
  ({
    line: `Trial · ${daysLeft} days left`,
    card: `${tierName} trial`,
    warning: `${tierName} trial`,
    lastDay: `${tierName} trial`,
    ended: `${tierName} trial`,
  })[stage]

/** Made up: what this Workspace has set up, so the card says what upgrading keeps. */
const getBody = (stage: TrialStage, daysLeft: number, safeCount: number): string | undefined =>
  ({
    line: undefined,
    card: `${daysLeft} days left. You've set 3 policies across ${formatSafeCount(Math.min(safeCount, 4))}.`,
    warning: `${daysLeft} days left. Upgrade to keep Monitor and team access.`,
    lastDay: 'Ends today. Upgrade to keep Monitor and team access.',
    ended: 'Ended. Your Workspace data is kept for 90 days.',
  })[stage]

/**
 * The trial, floating over the foot of the sidebar. It grows from one line to a card as the trial runs out.
 * Dismissing it hides it until the next stage; the badge beside the logo keeps the days in view.
 */
export const TrialCard = ({ shell }: { shell: Shell }): ReactElement | null => {
  const [dismissed, setDismissed] = useState<string | null>(null)
  const [isActive, setIsActive] = useState(false)
  const trial = getTrialStatus(shell.scenario)
  const planLink = shell.getLink('plan')
  if (!trial || planLink.kind === 'pickSafe') return null

  const { stage, daysLeft, tierName } = trial
  const stageKey = `${tierName}:${stage}`
  if (dismissed === stageKey) return null

  const isAdmin = shell.role === 'admin'
  const href = planLink.href
  const body = getBody(stage, daysLeft, shell.workspace.safes.length)
  const dismiss = (
    <button
      type="button"
      className={cn(
        'ml-auto shrink-0 cursor-pointer rounded-sm p-0.5 text-muted-foreground transition-opacity hover:text-foreground focus-visible:opacity-100',
        isActive ? 'opacity-100' : 'opacity-0',
      )}
      aria-label="Dismiss"
      onClick={() => setDismissed(stageKey)}
      data-testid="unified-trial-dismiss"
    >
      <X className="size-3.5" aria-hidden />
    </button>
  )

  return (
    <section
      aria-label="Trial"
      className={cn(
        'relative flex flex-col gap-2 rounded-lg border border-border bg-background p-3 text-xs shadow-lg',
        stage !== 'line' && 'h-full',
      )}
      data-testid={`unified-trial-card-${stage}`}
      onMouseEnter={() => setIsActive(true)}
      onMouseLeave={() => setIsActive(false)}
      onFocus={() => setIsActive(true)}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setIsActive(false)}
    >
      {stage === 'line' ? (
        <>
          <div className="flex items-center gap-2">
            <span className="truncate text-muted-foreground">{getTitle(stage, daysLeft, tierName)}</span>
            {dismiss}
          </div>
          {isAdmin && (
            <div className="flex items-center gap-3">
              <Link
                href={href}
                className={cn(
                  'text-muted-foreground transition-opacity hover:underline focus-visible:opacity-100',
                  isActive ? 'opacity-100' : 'opacity-0',
                )}
              >
                Compare plans
              </Link>
              <Link href={href} className="font-medium hover:underline">
                Upgrade
              </Link>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-semibold">{getTitle(stage, daysLeft, tierName)}</p>
            {dismiss}
          </div>
          {stage !== 'ended' && (
            <div className="h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
              <div
                className={cn('h-full rounded-full', URGENT.includes(stage) ? 'bg-warning-strong' : 'bg-green-500')}
                style={{ width: `${((TRIAL_LENGTH - daysLeft) / TRIAL_LENGTH) * 100}%` }}
              />
            </div>
          )}
          {body && <p className="text-muted-foreground">{body}</p>}
          {isAdmin ? (
            <div className="mt-auto flex flex-col items-center gap-2">
              <Link
                href={href}
                className={cn(
                  'text-muted-foreground transition-opacity hover:underline focus-visible:opacity-100',
                  isActive ? 'opacity-100' : 'opacity-0',
                )}
              >
                Compare plans
              </Link>
              <Button
                size="2xs"
                variant={isActive ? 'default' : 'secondary'}
                className="w-full"
                nativeButton={false}
                render={<Link href={href} />}
                data-testid="unified-trial-upgrade"
              >
                Upgrade
              </Button>
            </div>
          ) : (
            <p className="mt-auto font-medium">Ask an admin to upgrade.</p>
          )}
        </>
      )}
    </section>
  )
}

/** The top of the sidebar footer: the Developer group, with the trial card, or on Free the Free card, floating over the footer below it. */
export const ShellFooterTop = (): ReactElement => {
  const shell = useShell()
  const isNarrow = useIsBelowMd()
  // White page on desktop: the developer tools move to the status bar.
  const hasStatusBar = shell.scenario.surface === 'whitePage' && !isNarrow
  const isFree = !shell.hasPro && !getTrialStatus(shell.scenario)
  return (
    <div className={cn(css.hideGroupLabel, css.refined)}>
      {!hasStatusBar && <SidebarDeveloperGroup />}
      <div className={cn('absolute inset-x-2 bottom-2 z-20 group-data-[collapsible=icon]:hidden', css.trialOverlay)}>
        {isFree ? <FreeCard shell={shell} /> : <TrialCard shell={shell} />}
      </div>
    </div>
  )
}
