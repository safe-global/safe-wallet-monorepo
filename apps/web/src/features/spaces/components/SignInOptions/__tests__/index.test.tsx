import { render, screen } from '@/tests/test-utils'
import SignInOptions from '../index'

const mockAfterSignIn = vi.fn()

vi.mock('@/services/analytics', () => ({
  trackEvent: vi.fn(),
}))
vi.mock('@/services/analytics/types', async () => ({
  ...(await vi.importActual('@/services/analytics/types')),
  EventType: { META: 'meta' },
}))

vi.mock('@/services/siwe/useSiwe', () => ({
  useSiwe: () => ({ signIn: vi.fn(), loading: false }),
}))

vi.mock('../../../public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: () => null,
}))

vi.mock('@/features/oidc-auth/public/components/OidcSignInOptions', () => ({
  default: () => <div data-testid="oidc-sign-in-options" />,
}))

describe('SignInOptions', () => {
  it('renders the wallet button above the OIDC options', () => {
    render(<SignInOptions afterSignIn={mockAfterSignIn} />)

    const wallet = screen.getByTestId('connect-wallet-btn')
    const oidc = screen.getByTestId('oidc-sign-in-options')

    expect(wallet.compareDocumentPosition(oidc) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0)
  })

  it('should show "Connect wallet" text on the wallet button', () => {
    render(<SignInOptions afterSignIn={mockAfterSignIn} />)

    expect(screen.getByText('Connect wallet')).toBeInTheDocument()
  })
})
