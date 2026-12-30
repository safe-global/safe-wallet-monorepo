import { fireEvent, render, screen } from '@/tests/test-utils'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import { OidcConnection } from '../../../constants'
import GoogleSignInButton from '../index'

const mockLoginWithRedirect = vi.fn()

vi.mock('@/services/analytics', () => ({
  trackEvent: vi.fn(),
}))
vi.mock('@/services/analytics/types', async () => ({
  ...(await vi.importActual('@/services/analytics/types')),
  EventType: { META: 'meta' },
}))

vi.mock('../../../hooks/useOidcLogin', () => ({
  useOidcLogin: () => ({ loginWithRedirect: mockLoginWithRedirect }),
}))

const mockUseHasFeature = vi.fn(() => true)

vi.mock('@/hooks/useChains', () => ({
  useHasFeature: () => mockUseHasFeature(),
}))

describe('GoogleSignInButton', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseHasFeature.mockReturnValue(true)
  })

  it('should render nothing when feature flag is disabled', () => {
    mockUseHasFeature.mockReturnValue(false)

    const { container } = render(<GoogleSignInButton />)

    expect(container).toBeEmptyDOMElement()
  })

  it('should render the sign in button', () => {
    render(<GoogleSignInButton />)

    expect(screen.getByTestId('google-login-btn')).toBeInTheDocument()
    expect(screen.getByText('Continue with Google')).toBeInTheDocument()
  })

  it('should track analytics event on click', () => {
    render(<GoogleSignInButton />)

    fireEvent.click(screen.getByTestId('google-login-btn'))

    expect(trackEvent).toHaveBeenCalledWith(SPACE_EVENTS.GOOGLE_SIGN_IN)
  })

  it('should call loginWithRedirect with google-oauth2 connection on click', () => {
    render(<GoogleSignInButton />)

    fireEvent.click(screen.getByTestId('google-login-btn'))

    expect(mockLoginWithRedirect).toHaveBeenCalledWith(OidcConnection.GOOGLE)
  })
})
