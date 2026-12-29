import { MixpanelEventParams, PlanSelectionEntryPoint } from '@/services/analytics/mixpanel-events'
import { trackPlanSelectionStarted } from '@/features/spaces/public/services/planSelection'
import type { notesUpgradePrompt } from '../utils'

export const trackNotesUpgradeClick = (prompt: ReturnType<typeof notesUpgradePrompt>): void =>
  trackPlanSelectionStarted({ [MixpanelEventParams.ENTRY_POINT]: PlanSelectionEntryPoint.UPGRADE_PROMPT, ...prompt })
