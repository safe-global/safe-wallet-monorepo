import type { ReactElement } from 'react'
import { Info } from 'lucide-react'
import ProTag from '@safe-global/views/components/common/ProTag'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { Typography } from '@safe-global/views/components/ui/typography'
import { AppRoutes } from '@/config/routes'
import ProChip from '@/public/images/safe-pro/pro-chip.svg'
import { maybePlural } from '@safe-global/utils/utils/formatters'
import {
  MixpanelEventParams,
  PlanSelectionEntryPoint,
  UpgradeFeature,
  UpgradeLocation,
} from '@/services/analytics/mixpanel-events'
import { useTrackOnce } from '@/services/analytics/useTrackOnce'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { trackPlanSelectionStarted } from '@/features/spaces/public/services/planSelection'

const PROMPT = {
  [MixpanelEventParams.FEATURE]: UpgradeFeature.SPONSORED_TX,
  [MixpanelEventParams.LOCATION]: UpgradeLocation.TX_FLOW_GAS,
}

/** "Nov 1, 00:00 UTC": the reset moment of a sponsored-transactions cycle, always in UTC so every member reads the same. */
export const formatResetsAt = (iso: string | null): string | null => {
  if (!iso) return null
  const timestamp = Date.parse(iso)
  if (Number.isNaN(timestamp)) return null
  const formatted = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'UTC',
  }).format(timestamp)
  return `${formatted} UTC`
}

const SponsoredTxsCounter = ({
  left,
  quota,
  resetsAt,
  isSubscription,
  isPro,
}: {
  /** Null reads as unlimited. */
  left: number | null
  /** The plan's allowance per cycle on a Pro Safe, the free daily limit otherwise. */
  quota: number | null
  resetsAt: string | null
  /** Counts a plan's allowance per cycle instead of the free daily limit. */
  isSubscription: boolean
  /** Shows the Pro chip instead of the PRO tag with its offer; null (plan unknown, or Pro does not apply as in Safe creation) shows neither. */
  isPro: boolean | null
}): ReactElement => {
  const resets = formatResetsAt(resetsAt)
  useTrackOnce(SAFE_PRO_EVENTS.UPGRADE_PROMPT_VIEWED, PROMPT, !isPro)

  return (
    <div className="flex items-center justify-between gap-3 bg-muted px-4 py-2" data-testid="sponsored-txs-counter">
      <Typography variant="paragraph-small" className="flex flex-wrap items-baseline gap-1">
        {left === null ? (
          <span>Unlimited sponsored transactions</span>
        ) : isSubscription ? (
          <span>
            <span className="font-semibold" data-testid="sponsored-txs-left">
              {left}
            </span>
            <span className="text-muted-foreground">
              {` sponsored transaction${maybePlural(left)} left this month`}
            </span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1">
            <span data-testid="sponsored-txs-left">
              <span className="font-semibold">{left}</span>
              {` sponsored transaction${maybePlural(left)} left today`}
            </span>
            {quota !== null && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <span className="leading-none" data-testid="sponsored-txs-info">
                      <Info className="size-4 text-muted-foreground" />
                    </span>
                  }
                />
                <TooltipContent>
                  {quota} sponsored transaction{maybePlural(quota)} per day
                </TooltipContent>
              </Tooltip>
            )}
          </span>
        )}
        {resets && <span className="text-xs text-muted-foreground">· Resets {resets}</span>}
      </Typography>

      {isPro === null ? (
        <span className="block h-5 w-8 shrink-0" aria-hidden />
      ) : isPro ? (
        <span className="block h-5 w-8 shrink-0" role="img" aria-label="Safe Pro">
          <ProChip className="size-full" />
        </span>
      ) : (
        <ProTag
          href={AppRoutes.welcome.spaces}
          onUpgradeClick={() =>
            trackPlanSelectionStarted({
              [MixpanelEventParams.ENTRY_POINT]: PlanSelectionEntryPoint.UPGRADE_PROMPT,
              ...PROMPT,
            })
          }
        />
      )}
    </div>
  )
}

export default SponsoredTxsCounter
