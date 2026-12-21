import type { ReactElement } from 'react'
import ProTag from '@safe-global/views/components/common/ProTag'
import { AppRoutes } from '@/config/routes'
import { trackPlanSelectionStarted } from '@/features/spaces/public/services/planSelection'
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
    <div className="flex min-h-11 items-center rounded-t-md bg-muted p-1.5" data-testid="pro-checks-row">
      {hasProFeatures ? (
        <span className="block h-5 w-8" aria-label="Safe Pro">
          <ProChip className="size-full" />
        </span>
      ) : (
        <ProTag
          title="Catch risky transactions with extra checks"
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
