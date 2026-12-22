import { trackEvent } from '@/services/analytics'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import type * as PlanSelection from '../planSelection'
import { PLANS_ENTRY_TTL_MS, _resetPlansEntry, takePlansEntry, trackPlanSelectionStarted } from '../planSelection'

jest.mock('@/services/analytics', () => ({
  ...jest.requireActual('@/services/analytics'),
  trackEvent: jest.fn(),
}))

describe('planSelection', () => {
  beforeEach(() => {
    _resetPlansEntry()
    jest.clearAllMocks()
  })

  it('tracks the start and hands its entry to the next Plans page once, then reads direct', () => {
    trackPlanSelectionStarted({ 'Entry Point': 'sidebar' })
    expect(trackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED, { 'Entry Point': 'sidebar' })
    expect(takePlansEntry()).toEqual({ 'Entry Point': 'sidebar' })
    expect(trackEvent).toHaveBeenCalledTimes(1)

    expect(takePlansEntry()).toEqual({ 'Entry Point': 'direct' })
    expect(trackEvent).toHaveBeenLastCalledWith(SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED, { 'Entry Point': 'direct' })
  })

  it('hands the entry to a Plans page in another tab', () => {
    trackPlanSelectionStarted({ 'Entry Point': 'upgrade_prompt' })

    jest.isolateModules(() => {
      const otherTab = jest.requireActual<typeof PlanSelection>('../planSelection')
      expect(otherTab.takePlansEntry()).toEqual({ 'Entry Point': 'upgrade_prompt' })
    })
    expect(takePlansEntry()).toEqual({ 'Entry Point': 'direct' })
  })

  it('reads direct when the Plans page opens too long after the click', () => {
    trackPlanSelectionStarted({ 'Entry Point': 'upgrade_prompt' })
    jest.advanceTimersByTime(PLANS_ENTRY_TTL_MS + 1)

    expect(takePlansEntry()).toEqual({ 'Entry Point': 'direct' })
    expect(trackEvent).toHaveBeenLastCalledWith(SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED, { 'Entry Point': 'direct' })
  })
})
