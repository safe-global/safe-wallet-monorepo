import {
  MixpanelEventParams,
  PlanSelectionEntryPoint,
  UpgradeFeature,
  type UpgradeLocation,
} from '@/services/analytics/mixpanel-events'
import { trackPlanSelectionStarted } from '@/features/spaces/public/services/planSelection'

/** The properties of every Workspace note event: never the note's text or the Safe's address */
export const noteEventProps = (chainId: string, isWorkspacePro: boolean) => ({
  [MixpanelEventParams.CHAIN_ID]: chainId,
  [MixpanelEventParams.WORKSPACE_PRO]: isWorkspacePro,
})

/** A locked note field or hidden note, shown because the plan has no notes */
export const notesUpgradePrompt = (location: UpgradeLocation, chainId: string) => ({
  [MixpanelEventParams.FEATURE]: UpgradeFeature.WORKSPACE_NOTES,
  [MixpanelEventParams.LOCATION]: location,
  ...noteEventProps(chainId, false),
})

export const trackNotesUpgradeClick = (prompt: ReturnType<typeof notesUpgradePrompt>): void =>
  trackPlanSelectionStarted({ [MixpanelEventParams.ENTRY_POINT]: PlanSelectionEntryPoint.UPGRADE_PROMPT, ...prompt })
