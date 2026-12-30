import type * as HypernativeModule from '@/services/analytics/events/hypernative'
import { render, screen } from '@/tests/test-utils'
import userEvent from '@testing-library/user-event'
import { HnLoginCard } from '../HnLoginCard'
import { trackEvent } from '@/services/analytics'
import { HYPERNATIVE_EVENTS } from '@/services/analytics/events/hypernative'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { HYPERNATIVE_SOURCE } from '@/services/analytics/events/hypernative'

const mockInitiateLogin = vi.fn()

vi.mock('@/hooks/useIsSafeOwner', () => ({
  default: () => true,
}))

vi.mock('../../../public/hooks/useHypernativeOAuth', () => ({
  useHypernativeOAuth: () => ({
    isAuthenticated: false,
    isTokenExpired: false,
    isSessionRejected: false,
    initiateLogin: mockInitiateLogin,
  }),
}))

vi.mock('@/services/analytics', () => ({
  trackEvent: vi.fn(),
}))
vi.mock('@/services/analytics/events/hypernative', async () => ({
  ...(await vi.importActual('@/services/analytics/events/hypernative')),
  HYPERNATIVE_EVENTS: (await vi.importActual<typeof HypernativeModule>('@/services/analytics/events/hypernative'))
    .HYPERNATIVE_EVENTS,
}))

describe('HnLoginCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should track HYPERNATIVE_LOGIN_CLICKED with Queue source when login is clicked', async () => {
    const user = userEvent.setup()

    render(<HnLoginCard />)

    await user.click(screen.getByText('Log in'))

    expect(trackEvent).toHaveBeenCalledWith(HYPERNATIVE_EVENTS.HYPERNATIVE_LOGIN_CLICKED, {
      [MixpanelEventParams.SOURCE]: HYPERNATIVE_SOURCE.Queue,
    })
    expect(mockInitiateLogin).toHaveBeenCalled()
  })
})
