import { faker } from '@faker-js/faker'
import { trackEvent } from '@/services/analytics'
import { TrackingLocation } from '../mixpanel-events'
import { trackShowAllTokens } from '../trackShowAllTokens'

jest.mock('@/services/analytics', () => ({ trackEvent: jest.fn() }))

describe('trackShowAllTokens', () => {
  beforeEach(() => jest.clearAllMocks())

  it.each([
    [true, 'Show default tokens'],
    [false, 'Show all tokens'],
  ])('names the state left in GA and sends the new one to Mixpanel when set to %s', (showAll, action) => {
    const spaceId = faker.string.uuid()

    trackShowAllTokens(showAll, TrackingLocation.WORKSPACE, spaceId)

    expect(jest.mocked(trackEvent).mock.calls).toEqual([
      [
        { action, category: 'assets', label: 'workspace_assets' },
        { Location: 'workspace', workspace_id: spaceId, 'Show All Tokens': showAll },
      ],
    ])
  })

  it('labels a toggle on the Safe page', () => {
    trackShowAllTokens(true, TrackingLocation.SAFE, null)

    expect(trackEvent).toHaveBeenCalledWith(expect.objectContaining({ label: 'safe_assets' }), {
      Location: 'safe',
      'Show All Tokens': true,
    })
  })
})
