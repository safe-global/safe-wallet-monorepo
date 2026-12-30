import { MixpanelEvent, MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { trackMixpanelEvent } from '@/services/analytics'
import { SAFE_PRO_INTRO_URL } from '@/config/constants'
import { trackSafeProBannerClick } from '../trackSafeProBannerClick'

vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackMixpanelEvent: vi.fn(),
}))

describe('trackSafeProBannerClick', () => {
  it('sends the banner location and the URL it opens to Mixpanel', () => {
    trackSafeProBannerClick('my_accounts', SAFE_PRO_INTRO_URL)

    expect(trackMixpanelEvent).toHaveBeenCalledWith(MixpanelEvent.SAFE_PRO_BANNER_CLICKED, {
      [MixpanelEventParams.LOCATION]: 'my_accounts',
      [MixpanelEventParams.DESTINATION_URL]: SAFE_PRO_INTRO_URL,
    })
  })
})
