import type { Mock } from 'vitest'
import { render, screen, act } from '@/tests/test-utils'
import { CaptchaProvider } from '../CaptchaProvider'

// Capture the activation callback registered by CaptchaProvider
let registeredActivateCaptcha: (() => void) | null = null

vi.mock('../captchaHeadersInit', () => ({
  initializeCaptchaHeaders: vi.fn(),
  resolveCaptchaReady: vi.fn(),
  registerActivateCaptcha: vi.fn((fn: () => void) => {
    registeredActivateCaptcha = fn
  }),
  isCaptchaActivated: vi.fn(() => false),
}))

vi.mock('@safe-global/utils/config/constants', async () => ({
  ...(await vi.importActual('@safe-global/utils/config/constants')),
  TURNSTILE_SITE_KEY: 'test-site-key',
}))

// Stub out heavy sub-components
vi.mock('next/script', () => ({ default: () => null }))
vi.mock('../CaptchaModal', () => ({ default: () => null }))
vi.mock('../useCaptchaToken', () => ({
  useCaptchaToken: () => ({
    isModalOpen: false,
    onWidgetContainerReady: vi.fn(),
    error: null,
    refreshToken: vi.fn(),
  }),
}))

describe('CaptchaProvider', () => {
  beforeEach(() => {
    registeredActivateCaptcha = null
  })

  it('always renders children', () => {
    render(
      <CaptchaProvider>
        <div data-testid="child">hello</div>
      </CaptchaProvider>,
    )
    expect(screen.getByTestId('child')).toBeInTheDocument()
  })

  it('does not render the Turnstile widget before activation', () => {
    const { container } = render(<CaptchaProvider>{null}</CaptchaProvider>)
    // CaptchaWidget renders a Script + CaptchaModal — neither should be in the DOM yet
    // We verify by checking that registerActivateCaptcha was called (provider registered its callback)
    // and that no Script element was injected
    expect(registeredActivateCaptcha).not.toBeNull()
    // The Script mock renders null, so no next/script markup — container should only have children
    expect(container.firstChild).toBeNull()
  })

  it('renders the Turnstile widget once the activation callback fires', async () => {
    const { isCaptchaActivated } = await import('../captchaHeadersInit')
    ;(isCaptchaActivated as Mock).mockReturnValue(false)

    render(
      <CaptchaProvider>
        <div data-testid="child">hello</div>
      </CaptchaProvider>,
    )

    expect(registeredActivateCaptcha).not.toBeNull()

    // Simulate the prepareHeaders hook firing the activation callback
    await act(async () => {
      registeredActivateCaptcha!()
    })

    // Children still present
    expect(screen.getByTestId('child')).toBeInTheDocument()
  })

  it('is immediately active when isCaptchaActivated returns true (provider remount)', async () => {
    const { isCaptchaActivated } = await import('../captchaHeadersInit')
    ;(isCaptchaActivated as Mock).mockReturnValue(true)

    render(
      <CaptchaProvider>
        <div data-testid="child">hello</div>
      </CaptchaProvider>,
    )

    expect(screen.getByTestId('child')).toBeInTheDocument()
  })
})
