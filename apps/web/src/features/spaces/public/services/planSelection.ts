import { trackEvent } from '@/services/analytics'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { MixpanelEventParams, PlanSelectionEntryPoint } from '@/services/analytics/mixpanel-events'
import local from '@/services/local-storage/local'

type Props = Record<string, unknown>

// In localStorage, not memory: upgrade prompts open the Workspaces sign-in in a new tab
const PENDING_ENTRY_KEY = 'planSelectionEntry'

/** A Plans page opened later than this after the click was not reached through it */
export const PLANS_ENTRY_TTL_MS = 30 * 60 * 1000

/** For clicks that navigate to the Plans page: the page picks the entry props up when it renders. */
export const trackPlanSelectionStarted = (props: Props): void => {
  trackEvent(SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED, props)
  local.setWithExpiry(PENDING_ENTRY_KEY, props, PLANS_ENTRY_TTL_MS)
}

/** The entry that led here, consumed once; a Plans page opened without one was reached directly and starts the flow itself. */
export const takePlansEntry = (): Props => {
  const entry = local.getWithExpiry<Props>(PENDING_ENTRY_KEY)
  local.removeItem(PENDING_ENTRY_KEY)
  if (entry) {
    return entry
  }
  const direct = { [MixpanelEventParams.ENTRY_POINT]: PlanSelectionEntryPoint.DIRECT }
  trackEvent(SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED, direct)
  return direct
}

export const _resetPlansEntry = (): void => {
  local.removeItem(PENDING_ENTRY_KEY)
}
