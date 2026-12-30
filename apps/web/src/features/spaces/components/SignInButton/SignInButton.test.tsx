import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import type { ConnectedWallet } from '@/hooks/wallets/useOnboard'
import SignInButton from './index'

const mockSignIn = vi.fn()
const mockDispatch = vi.fn()
const mockWallet = vi.fn<(...args: []) => ConnectedWallet | null>()
const mockIsSmartContractWallet = vi.fn<(...args: [string, string]) => Promise<boolean>>()
const mockIsLedger = vi.fn<(...args: [unknown]) => boolean>()
const mockGetWalletConnectLabel = vi.fn<(...args: [unknown]) => string | undefined>()

vi.mock('@/services/analytics', () => ({
  trackEvent: vi.fn(),
}))
vi.mock('@/services/analytics/events/overview', async () => ({
  ...(await vi.importActual('@/services/analytics/events/overview')),
  OVERVIEW_EVENTS: { OPEN_ONBOARD: {} },
}))

vi.mock('@/services/analytics/events/spaces', () => ({
  SPACE_EVENTS: {
    SIGN_IN_BUTTON: { action: 'Open sign in message', category: 'spaces' },
    AUTH_LOGIN_SUCCEEDED: { action: 'Auth (SIWE / Email) success', category: 'spaces' },
    AUTH_LOGIN_FAILED: { action: 'Auth (SIWE / Email) failure', category: 'spaces' },
  },
  SPACE_LABELS: {},
}))

vi.mock('@/services/siwe/useSiwe', () => ({
  useSiwe: () => ({ signIn: mockSignIn, loading: false }),
}))

vi.mock('@/store', () => ({
  useAppDispatch: () => mockDispatch,
  useAppSelector: (selector: (state: unknown) => unknown) => selector({ auth: { sessionExpiresAt: null } }),
}))

vi.mock('@/store/authSlice', () => ({
  setAuthenticated: (value: number) => ({ type: 'auth/setAuthenticated', payload: value }),
  SESSION_LIFETIME_MS: 24 * 60 * 60 * 1000,
  isAuthenticated: () => false,
}))

vi.mock('@/store/notificationsSlice', () => ({
  showNotification: (payload: unknown) => ({ type: 'notifications/show', payload }),
}))

vi.mock('@/services/exceptions', () => ({
  logError: vi.fn(),
}))

vi.mock('@safe-global/utils/services/exceptions/ErrorCodes', () => ({
  default: { _640: '_640' },
}))

vi.mock('../../public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: () => '42',
}))

vi.mock('@/hooks/wallets/useWallet', () => ({
  default: () => mockWallet(),
}))

vi.mock('@/hooks/wallets/useOnboard', () => ({
  getWalletConnectLabel: (wallet: unknown) => mockGetWalletConnectLabel(wallet),
}))

vi.mock('@/utils/wallets', () => ({
  isSmartContractWallet: (chainId: string, address: string) => mockIsSmartContractWallet(chainId, address),
  isLedger: (wallet: unknown) => mockIsLedger(wallet),
}))

vi.mock('@/components/welcome/WelcomeLogin/WalletLogin', () => ({
  default: ({ onContinue }: { onContinue: () => void }) => <button onClick={onContinue}>Sign in</button>,
}))

const defaultWallet = {
  label: 'MetaMask',
  address: '0x1234567890abcdef1234567890abcdef12345678',
  chainId: '1',
  provider: {} as unknown,
} as ConnectedWallet

describe('SignInButton tracking', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockWallet.mockReturnValue(defaultWallet)
    mockIsSmartContractWallet.mockResolvedValue(false)
    mockIsLedger.mockReturnValue(false)
    mockGetWalletConnectLabel.mockReturnValue(undefined)
  })

  it('tracks AUTH_LOGIN_SUCCEEDED with spaceId and method sent to both GA (label) and Mixpanel (additionalParameters)', async () => {
    mockSignIn.mockResolvedValue({ token: 'abc' })

    render(<SignInButton redirectLoading={false} afterSignIn={vi.fn()} />)
    fireEvent.click(screen.getByText('Sign in'))

    await waitFor(() => {
      expect(trackEvent).toHaveBeenNthCalledWith(
        2,
        { ...SPACE_EVENTS.AUTH_LOGIN_SUCCEEDED, label: '42' },
        expect.objectContaining({ spaceId: '42', method: 'siwe' }),
      )
    })
  })

  it('tracks AUTH_LOGIN_FAILED with failure_reason on sign in error', async () => {
    const error = new Error('User rejected')
    mockSignIn.mockRejectedValue(error)

    render(<SignInButton redirectLoading={false} afterSignIn={vi.fn()} />)
    fireEvent.click(screen.getByText('Sign in'))

    await waitFor(() => {
      expect(trackEvent).toHaveBeenCalledWith(SPACE_EVENTS.AUTH_LOGIN_FAILED, {
        'Failure Reason': 'User rejected',
        method: 'siwe',
      })
    })
  })

  it('tracks AUTH_LOGIN_FAILED when signIn returns an error object', async () => {
    mockSignIn.mockResolvedValue({ error: new Error('Signature failed') })

    render(<SignInButton redirectLoading={false} afterSignIn={vi.fn()} />)
    fireEvent.click(screen.getByText('Sign in'))

    await waitFor(() => {
      expect(trackEvent).toHaveBeenCalledWith(SPACE_EVENTS.AUTH_LOGIN_FAILED, {
        'Failure Reason': 'Signature failed',
        method: 'siwe',
      })
    })
  })

  it('does not track AUTH_LOGIN_SUCCEEDED when signIn returns null', async () => {
    mockSignIn.mockResolvedValue(null)

    render(<SignInButton redirectLoading={false} afterSignIn={vi.fn()} />)
    fireEvent.click(screen.getByText('Sign in'))

    await waitFor(() => {
      expect(trackEvent).not.toHaveBeenCalledWith(
        expect.objectContaining({ action: SPACE_EVENTS.AUTH_LOGIN_SUCCEEDED.action }),
        expect.anything(),
      )
    })
  })
})

describe('SignInButton error messages', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockWallet.mockReturnValue(defaultWallet)
    mockIsSmartContractWallet.mockResolvedValue(false)
    mockIsLedger.mockReturnValue(false)
    mockGetWalletConnectLabel.mockReturnValue(undefined)
  })

  it('shows smart contract wallet error with WalletConnect peer name', async () => {
    mockIsSmartContractWallet.mockResolvedValue(true)
    mockGetWalletConnectLabel.mockReturnValue('Safe{Wallet}')
    mockSignIn.mockRejectedValue(new Error('cannot sign'))

    render(<SignInButton redirectLoading={false} afterSignIn={vi.fn()} />)
    fireEvent.click(screen.getByText('Sign in'))

    await waitFor(() => {
      expect(mockDispatch).toHaveBeenCalledWith({
        type: 'notifications/show',
        payload: expect.objectContaining({
          message: 'Safe{Wallet} for logging into Workspace is not supported at the moment.',
          variant: 'error',
        }),
      })
    })
  })

  it('shows smart contract wallet error with wallet label as fallback', async () => {
    mockIsSmartContractWallet.mockResolvedValue(true)
    mockGetWalletConnectLabel.mockReturnValue(undefined)
    mockSignIn.mockRejectedValue(new Error('cannot sign'))

    render(<SignInButton redirectLoading={false} afterSignIn={vi.fn()} />)
    fireEvent.click(screen.getByText('Sign in'))

    await waitFor(() => {
      expect(mockDispatch).toHaveBeenCalledWith({
        type: 'notifications/show',
        payload: expect.objectContaining({
          message: 'MetaMask for logging into Workspace is not supported at the moment.',
          variant: 'error',
        }),
      })
    })
  })

  it('shows Ledger error when signing fails with a Ledger wallet', async () => {
    mockIsLedger.mockReturnValue(true)
    mockSignIn.mockRejectedValue(new Error('Ledger device error'))

    render(<SignInButton redirectLoading={false} afterSignIn={vi.fn()} />)
    fireEvent.click(screen.getByText('Sign in'))

    await waitFor(() => {
      expect(mockDispatch).toHaveBeenCalledWith({
        type: 'notifications/show',
        payload: expect.objectContaining({
          message: 'Ledger for logging into Workspace is not supported at the moment.',
          variant: 'error',
        }),
      })
    })
  })

  it('shows generic error for non-smart-contract, non-Ledger failures', async () => {
    mockSignIn.mockRejectedValue(new Error('network error'))

    render(<SignInButton redirectLoading={false} afterSignIn={vi.fn()} />)
    fireEvent.click(screen.getByText('Sign in'))

    await waitFor(() => {
      expect(mockDispatch).toHaveBeenCalledWith({
        type: 'notifications/show',
        payload: expect.objectContaining({
          message: 'Something went wrong while trying to sign in',
          variant: 'error',
        }),
      })
    })
  })
})
