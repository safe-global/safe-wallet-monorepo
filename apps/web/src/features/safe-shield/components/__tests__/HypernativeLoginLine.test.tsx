import { fireEvent, render, screen } from '@/tests/test-utils'
import { hypernativeAuthStatusBuilder } from '@/tests/builders/hypernativeAuthStatus'
import { HYPERNATIVE_EVENTS } from '@/services/analytics/events/hypernative'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { HYPERNATIVE_SOURCE } from '@/services/analytics/events/hypernative'
import { HypernativeLoginLine } from '../HypernativeLoginLine'

const mockTrackEvent = vi.fn()
vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}))

describe('HypernativeLoginLine', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders nothing without Hypernative auth', () => {
    const { container } = render(<HypernativeLoginLine />)

    expect(container).toBeEmptyDOMElement()
  })

  it('offers a logged-out user to log in, tracking the click with the Copilot source', () => {
    const hypernativeAuth = hypernativeAuthStatusBuilder().build()
    render(<HypernativeLoginLine hypernativeAuth={hypernativeAuth} />)

    expect(screen.getByTestId('hypernative-login-line')).toHaveTextContent('Already using Hypernative? Log in')
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(hypernativeAuth.initiateLogin).toHaveBeenCalled()
    expect(mockTrackEvent).toHaveBeenCalledTimes(1)
    expect(mockTrackEvent).toHaveBeenCalledWith(HYPERNATIVE_EVENTS.HYPERNATIVE_LOGIN_CLICKED, {
      [MixpanelEventParams.SOURCE]: HYPERNATIVE_SOURCE.Copilot,
    })
  })

  it('offers the login again when the token expired', () => {
    const hypernativeAuth = hypernativeAuthStatusBuilder().with({ isAuthenticated: true, isTokenExpired: true }).build()
    render(<HypernativeLoginLine hypernativeAuth={hypernativeAuth} />)

    expect(screen.getByTestId('hypernative-login-line')).toBeInTheDocument()
  })

  it('asks to reconnect when the API rejected the session, tracking the click with the Copilot source', () => {
    const hypernativeAuth = hypernativeAuthStatusBuilder().with({ isSessionRejected: true }).build()
    render(<HypernativeLoginLine hypernativeAuth={hypernativeAuth} />)

    expect(screen.getByTestId('hypernative-reconnect-line')).toHaveTextContent(
      "Please reconnect your Hypernative account to review this transaction's risks.",
    )
    expect(screen.queryByTestId('hypernative-login-line')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reconnect to Hypernative' }))

    expect(hypernativeAuth.initiateLogin).toHaveBeenCalled()
    expect(mockTrackEvent).toHaveBeenCalledTimes(1)
    expect(mockTrackEvent).toHaveBeenCalledWith(HYPERNATIVE_EVENTS.HYPERNATIVE_LOGIN_CLICKED, {
      [MixpanelEventParams.SOURCE]: HYPERNATIVE_SOURCE.Copilot,
    })
  })

  it('renders nothing while the user is logged in', () => {
    const hypernativeAuth = hypernativeAuthStatusBuilder().with({ isAuthenticated: true }).build()
    const { container } = render(<HypernativeLoginLine hypernativeAuth={hypernativeAuth} />)

    expect(container).toBeEmptyDOMElement()
  })
})
