import type { MockedFunction } from 'vitest'
import { renderWithUserEvent, screen } from '@/tests/test-utils'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import PolicyUpsellBanner from '../index'

vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))

const mockTrackEvent = trackEvent as MockedFunction<typeof trackEvent>

describe('PolicyUpsellBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should, when Upgrade to Business is clicked, track the click and call onUpgrade', async () => {
    const onUpgrade = vi.fn()
    const { user } = renderWithUserEvent(
      <PolicyUpsellBanner planName="Starter" workspaceName="Acme Inc" onUpgrade={onUpgrade} />,
    )

    await user.click(screen.getByRole('button', { name: /Upgrade to Business/ }))

    const prompt = { Feature: 'policies', Location: 'policies_page' }
    expect(mockTrackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.UPGRADE_PROMPT_VIEWED, prompt)
    expect(mockTrackEvent).toHaveBeenCalledWith(POLICY_EVENTS.POLICY_UPSELL_UPGRADE_CLICKED, undefined)
    expect(mockTrackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED, {
      'Entry Point': 'upgrade_prompt',
      ...prompt,
    })
    expect(onUpgrade).toHaveBeenCalledTimes(1)
  })
})
