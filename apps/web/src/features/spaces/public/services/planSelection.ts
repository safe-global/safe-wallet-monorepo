import { trackEvent } from '@/services/analytics'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { MixpanelEventParams, PlanSelectionEntryPoint } from '@/services/analytics/mixpanel-events'
import { localItem } from '@/services/local-storage/local'

type Props = Record<string, unknown>

// In localStorage, not memory: upgrade prompts open the Workspaces sign-in in a new tab
const pendingEntry = localItem<{ props: Props; startedAt: number }>('planSelectionEntry')

/** A Plans page opened later than this after the click was not reached through it */
export const PLANS_ENTRY_TTL_MS = 30 * 60 * 1000

/** For clicks that navigate to the Plans page: the page picks the entry props up when it renders. */
export const trackPlanSelectionStarted = (props: Props): void => {
  trackEvent(SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED, props)
  pendingEntry.set({ props, startedAt: Date.now() })
}

/** The entry that led here, consumed once; a Plans page opened without one was reached directly and starts the flow itself. */
export const takePlansEntry = (): Props => {
  const entry = pendingEntry.get()
  pendingEntry.remove()
  if (entry && Date.now() - entry.startedAt < PLANS_ENTRY_TTL_MS) {
    return entry.props
  }
  const direct = { [MixpanelEventParams.ENTRY_POINT]: PlanSelectionEntryPoint.DIRECT }
  trackEvent(SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED, direct)
  return direct
}

export const _resetPlansEntry = (): void => {
  pendingEntry.remove()
}
