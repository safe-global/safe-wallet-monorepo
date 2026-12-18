import type { ReactElement } from 'react'
import NextLink from 'next/link'
import { Button } from '@safe-global/views/components/ui/button'
import { AppRoutes } from '@/config/routes'
import Track from '@/components/common/Track'
import {
  MixpanelEventParams,
  PlanSelectionEntryPoint,
  UpgradeFeature,
  UpgradeLocation,
} from '@/services/analytics/mixpanel-events'
import { useTrackOnce } from '@/services/analytics/useTrackOnce'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import ProChip from '@/public/images/safe-pro/pro-chip.svg'

const PROMPT = {
  [MixpanelEventParams.FEATURE]: UpgradeFeature.SAFE_SHIELD_CHECKS,
  [MixpanelEventParams.LOCATION]: UpgradeLocation.TX_FLOW_SAFE_SHIELD,
}

export const ProChecksRow = ({ hasProFeatures }: { hasProFeatures: boolean }): ReactElement => {
  useTrackOnce(SAFE_PRO_EVENTS.UPGRADE_PROMPT_VIEWED, PROMPT, !hasProFeatures)

  return (
    <div className="flex min-h-11 items-center justify-between rounded-t-md bg-muted p-2" data-testid="pro-checks-row">
      <span className="block h-5 w-8" aria-label="Safe Pro">
        <ProChip className="size-full" />
      </span>
      {!hasProFeatures && (
        <Track
          {...SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED}
          mixpanelParams={{ [MixpanelEventParams.ENTRY_POINT]: PlanSelectionEntryPoint.UPGRADE_PROMPT, ...PROMPT }}
          className="shrink-0"
        >
          <Button
            variant="outline"
            size="xs"
            render={<NextLink href={AppRoutes.welcome.spaces} />}
            data-testid="pro-upgrade-link"
          >
            Upgrade
          </Button>
        </Track>
      )}
    </div>
  )
}
