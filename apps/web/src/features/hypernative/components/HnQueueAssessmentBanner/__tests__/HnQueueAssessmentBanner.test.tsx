import type * as HypernativeModule from '@/services/analytics/events/hypernative'
import { render, screen } from '@/tests/test-utils'
import userEvent from '@testing-library/user-event'
import { HnQueueAssessmentBanner } from '../HnQueueAssessmentBanner'
import { trackEvent } from '@/services/analytics'
import { HYPERNATIVE_EVENTS } from '@/services/analytics/events/hypernative'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { HYPERNATIVE_SOURCE } from '@/services/analytics/events/hypernative'
import { Severity } from '@safe-global/utils/features/safe-shield/types'

const mockInitiateLogin = vi.fn()
let mockIsSessionRejected = false

vi.mock('../../../public/hooks/useHypernativeOAuth', () => ({
  useHypernativeOAuth: () => ({
    initiateLogin: mockInitiateLogin,
    isSessionRejected: mockIsSessionRejected,
  }),
}))

vi.mock('../../../hooks/useAssessmentUrl', () => ({
  useAssessmentUrl: () => 'https://hypernative.io/assessment/123',
}))

vi.mock('../../../hooks/useHnAssessmentSeverity', () => ({
  useHnAssessmentSeverity: () => Severity.WARN,
}))

vi.mock('@/services/analytics', () => ({
  trackEvent: vi.fn(),
}))
vi.mock('@/services/analytics/events/hypernative', async () => ({
  ...(await vi.importActual('@/services/analytics/events/hypernative')),
  HYPERNATIVE_EVENTS: (await vi.importActual<typeof HypernativeModule>('@/services/analytics/events/hypernative'))
    .HYPERNATIVE_EVENTS,
}))

describe('HnQueueAssessmentBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockIsSessionRejected = false
  })

  it('should track HYPERNATIVE_LOGIN_CLICKED with Queue source when login is clicked', async () => {
    const user = userEvent.setup()

    render(<HnQueueAssessmentBanner safeTxHash="0x123" assessment={undefined} isAuthenticated={false} />)

    await user.click(screen.getByRole('link', { name: 'Log in' }))

    expect(trackEvent).toHaveBeenCalledWith(HYPERNATIVE_EVENTS.HYPERNATIVE_LOGIN_CLICKED, {
      [MixpanelEventParams.SOURCE]: HYPERNATIVE_SOURCE.Queue,
    })
    expect(mockInitiateLogin).toHaveBeenCalled()
  })

  it('asks to reconnect when the API rejected the session', async () => {
    const user = userEvent.setup()
    mockIsSessionRejected = true
    render(<HnQueueAssessmentBanner safeTxHash="0x123" assessment={undefined} isAuthenticated={false} />)

    await user.click(screen.getByRole('link', { name: 'Reconnect to Hypernative' }))

    expect(
      screen.getByText("Please reconnect your Hypernative account to review this transaction's risks."),
    ).toBeVisible()
    expect(mockInitiateLogin).toHaveBeenCalledTimes(1)
    expect(trackEvent).toHaveBeenCalledWith(HYPERNATIVE_EVENTS.HYPERNATIVE_LOGIN_CLICKED, {
      [MixpanelEventParams.SOURCE]: HYPERNATIVE_SOURCE.Queue,
    })
  })

  it('should track SECURITY_REPORT_CLICKED when View details is clicked', async () => {
    const user = userEvent.setup()

    render(<HnQueueAssessmentBanner safeTxHash="0x123" assessment={undefined} isAuthenticated={true} />)

    await user.click(screen.getByText('View details'))

    expect(trackEvent).toHaveBeenCalledWith(HYPERNATIVE_EVENTS.SECURITY_REPORT_CLICKED)
  })
})
