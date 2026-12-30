import { render, screen, fireEvent } from '@/src/tests/test-utils'
import { ImportSignersContainer } from '../ImportSigners.container'

const mockRouterPush = vi.fn()
const mockInitiateConnection = vi.fn()
const mockUseBiometrics = vi.fn()

vi.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockRouterPush(...args),
    navigate: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    dismissAll: vi.fn(),
  },
}))

vi.mock('@/src/hooks/useBiometrics', () => ({
  useBiometrics: () => mockUseBiometrics(),
}))

vi.mock('@/src/features/WalletConnect/Signer/context/WalletConnectContext', () => ({
  useWalletConnectContext: () => ({ initiateConnection: mockInitiateConnection }),
}))

vi.mock('@/src/navigation/useScrollableHeader', () => ({
  useScrollableHeader: () => ({ handleScroll: vi.fn() }),
}))

vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0 }),
}))

describe('ImportSignersContainer', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseBiometrics.mockReturnValue({ isBiometricsEnabled: true })
  })

  it('renders all three signer import options', () => {
    render(<ImportSignersContainer />)

    expect(screen.getByText('Import using private key')).toBeTruthy()
    expect(screen.getByText('Connect hardware device')).toBeTruthy()
    expect(screen.getByText('Connect wallet app')).toBeTruthy()
  })

  it('calls initiateConnection when connect wallet app is pressed', () => {
    render(<ImportSignersContainer />)

    fireEvent.press(screen.getByTestId('connectSigner'))

    expect(mockInitiateConnection).toHaveBeenCalled()
  })

  it('navigates to private key screen when seed is pressed', () => {
    render(<ImportSignersContainer />)

    fireEvent.press(screen.getByTestId('seed'))

    expect(mockRouterPush).toHaveBeenCalledWith('/import-signers/signer')
  })

  it('navigates to hardware devices when hardware signer is pressed', () => {
    render(<ImportSignersContainer />)

    fireEvent.press(screen.getByTestId('hardwareSigner'))

    expect(mockRouterPush).toHaveBeenCalledWith('/import-signers/hardware-devices')
  })

  it('navigates to biometrics opt-in when biometrics is not enabled', () => {
    mockUseBiometrics.mockReturnValue({ isBiometricsEnabled: false })

    render(<ImportSignersContainer />)

    fireEvent.press(screen.getByTestId('seed'))

    expect(mockRouterPush).toHaveBeenCalledWith({
      pathname: '/biometrics-opt-in',
      params: { caller: '/import-signers' },
    })
  })
})
