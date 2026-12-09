import {
  MixpanelEventParams,
  PlanSelectionEntryPoint,
  UpgradeFeature,
  type UpgradeLocation,
} from '@/services/analytics/mixpanel-events'
import { trackPlanSelectionStarted } from '@/features/spaces/public/services/planSelection'

/** The properties of every Workspace note event, without Workspace Pro outside a Workspace: never the note's text or the Safe's address */
export const noteEventProps = (chainId: string, isWorkspacePro: boolean | undefined) => ({
  [MixpanelEventParams.CHAIN_ID]: chainId,
  ...(isWorkspacePro !== undefined && { [MixpanelEventParams.WORKSPACE_PRO]: isWorkspacePro }),
})

/** A locked note field or hidden note: shown to a Workspace whose plan has no notes, or to a Safe outside any Workspace */
export const notesUpgradePrompt = (location: UpgradeLocation, chainId: string, hasWorkspace = true) => ({
  [MixpanelEventParams.FEATURE]: UpgradeFeature.WORKSPACE_NOTES,
  [MixpanelEventParams.LOCATION]: location,
  ...noteEventProps(chainId, hasWorkspace ? false : undefined),
})

export const trackNotesUpgradeClick = (prompt: ReturnType<typeof notesUpgradePrompt>): void =>
  trackPlanSelectionStarted({ [MixpanelEventParams.ENTRY_POINT]: PlanSelectionEntryPoint.UPGRADE_PROMPT, ...prompt })
