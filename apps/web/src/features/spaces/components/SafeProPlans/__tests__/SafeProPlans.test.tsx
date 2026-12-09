import { screen } from '@testing-library/react'
import { renderOnFakeClock } from '@/tests/test-utils'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { MixpanelEventParams, PlanLocation, PlanSelectionEntryPoint } from '@/services/analytics/mixpanel-events'
import { _resetPlansEntry, trackPlanSelectionStarted } from '../../../public/services/planSelection'
import SafeProPlans from '../index'

const mockTrackEvent = jest.fn()
jest.mock('@/services/analytics', () => ({
  ...jest.requireActual('@/services/analytics'),
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}))

describe('SafeProPlans page', () => {
  beforeEach(() => {
    mockTrackEvent.mockClear()
    _resetPlansEntry()
  })

  it('records a Plans page view with entry sidebar when opened from the sidebar', () => {
    trackPlanSelectionStarted({ [MixpanelEventParams.ENTRY_POINT]: PlanSelectionEntryPoint.SIDEBAR })

    renderOnFakeClock(<SafeProPlans />)

    expect(mockTrackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.PLANS_PAGE_VIEWED, {
      [MixpanelEventParams.ENTRY_POINT]: PlanSelectionEntryPoint.SIDEBAR,
      [MixpanelEventParams.LOCATION]: PlanLocation.SAFE_PLANS_PAGE,
    })
  })

  it('shows the coming soon features last in the expanded table', async () => {
    const { user } = renderOnFakeClock(<SafeProPlans />)

    await user.click(screen.getByRole('button', { name: 'Expand table' }))

    const comingSoon = screen.getByText('Coming soon')
    const addOns = screen.getByText('Add-ons')
    expect(addOns.compareDocumentPosition(comingSoon) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('records the plan when Try for free is clicked', async () => {
    const { user } = renderOnFakeClock(<SafeProPlans />)

    await user.click(screen.getAllByRole('link', { name: /try for free/i })[0])

    expect(mockTrackEvent).toHaveBeenCalledWith(
      SAFE_PRO_EVENTS.PLAN_CTA_CLICKED,
      expect.objectContaining({ [MixpanelEventParams.TARGET_PLAN]: 'starter' }),
    )
  })
})
