import NextLink from 'next/link'
import { ArrowRight, Lock } from 'lucide-react'
import { highlightSafePro } from '@safe-global/views/components/common/ProHighlight'
import { Alert, AlertDescription, AlertTitle } from '@safe-global/views/components/ui/alert'
import { Button } from '@safe-global/views/components/ui/button'
import { Typography } from '@safe-global/views/components/ui/typography'
import { AppRoutes } from '@/config/routes'
import Track from '@/components/common/Track'
import { MixpanelEventParams, PlanSelectionEntryPoint, UpgradeLocation } from '@/services/analytics/mixpanel-events'
import type { UpgradeFeature } from '@/services/analytics/mixpanel-events'
import { useTrackOnce } from '@/services/analytics/useTrackOnce'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'

/** Safe Pro upsell replacing an add-policy action (proposer, spending limit) when `usePlanGate` requires an upgrade. */
const SafeProLock = ({ title, feature }: { title: string; feature: UpgradeFeature }) => {
  const prompt = {
    [MixpanelEventParams.FEATURE]: feature,
    [MixpanelEventParams.LOCATION]: UpgradeLocation.SETTINGS_SETUP,
  }
  useTrackOnce(SAFE_PRO_EVENTS.UPGRADE_PROMPT_VIEWED, prompt)

  return (
    <Alert variant="subtle" data-testid="safe-pro-lock">
      <Lock />
      <AlertTitle>
        <Typography variant="paragraph-bold">{highlightSafePro(title)}</Typography>
      </AlertTitle>
      <AlertDescription>
        <Typography>Existing ones stay active.</Typography>
        <Track
          {...SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED}
          mixpanelParams={{ [MixpanelEventParams.ENTRY_POINT]: PlanSelectionEntryPoint.UPGRADE_PROMPT, ...prompt }}
        >
          <Button size="action" render={<NextLink href={AppRoutes.welcome.spaces} />}>
            Try for free
            <ArrowRight data-icon="inline-end" className="text-badge-dot-success" />
          </Button>
        </Track>
      </AlertDescription>
    </Alert>
  )
}

export default SafeProLock
