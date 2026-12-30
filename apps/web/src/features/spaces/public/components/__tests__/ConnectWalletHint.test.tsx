import { fireEvent, render, screen } from '@/tests/test-utils'
import ConnectWalletHint from '../ConnectWalletHint'

const mockConnectWallet = vi.fn()
vi.mock('@/components/common/ConnectWallet/useConnectWallet', () => ({
  default: () => mockConnectWallet,
}))

describe('ConnectWalletHint', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the hint copy and a Connect button with the given test id', () => {
    render(<ConnectWalletHint testId="my-connect-button" />)

    expect(screen.getByText('Connect a wallet to discover accounts you own')).toBeInTheDocument()
    expect(screen.getByTestId('my-connect-button')).toBeInTheDocument()
  })

  it('triggers wallet connection when the button is clicked', () => {
    render(<ConnectWalletHint testId="my-connect-button" />)

    fireEvent.click(screen.getByTestId('my-connect-button'))
    expect(mockConnectWallet).toHaveBeenCalled()
  })
})
