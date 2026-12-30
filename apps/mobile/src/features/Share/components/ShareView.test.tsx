import type { Mock } from 'vitest'
import { render, fireEvent, waitFor } from '@/src/tests/test-utils'
import { ShareView } from './ShareView'
import Share from 'react-native-share'
import { useCopyAndDispatchToast } from '@/src/hooks/useCopyAndDispatchToast'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import type { SafeInfo } from '@/src/types/address'

// Mock react-native-share
vi.mock('react-native-share', () => ({
  default: {
    open: vi.fn().mockResolvedValue({}),
  },
}))

// Mock the copy hook
vi.mock('@/src/hooks/useCopyAndDispatchToast', () => ({
  useCopyAndDispatchToast: vi.fn(),
}))

vi.mock('@tamagui/toast', () => ({
  ToastViewport: () => null,
}))

const mockPush = vi.fn()
const mockBack = vi.fn()
vi.mock('expo-router', () => ({ router: { push: (path: string) => mockPush(path), back: () => mockBack() } }))

const mockCopyAndDispatchToast = vi.fn()

describe('ShareView', () => {
  beforeEach(() => {
    ;(useCopyAndDispatchToast as Mock).mockReturnValue(mockCopyAndDispatchToast)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('renders the safe address and contact name when activeSafe is provided', () => {
    const activeSafe = { address: '0x123', chainId: '1' } as SafeInfo
    const availableChains = [{ chainName: 'Ethereum' }, { chainName: 'Polygon' }] as Chain[]
    const { getByText } = render(<ShareView activeSafe={activeSafe} availableChains={availableChains} />, {
      initialStore: {
        addressBook: {
          contacts: {
            [activeSafe.address]: { name: 'Test Safe', value: activeSafe.address, chainIds: [] },
          },
          selectedContact: null,
        },
      },
    })
    expect(getByText(activeSafe.address)).toBeTruthy()
    expect(getByText('Test Safe')).toBeTruthy()
  })

  it('calls Share.open with the correct parameters when share button is pressed', async () => {
    const activeSafe = { address: '0x123', chainId: '1' } as SafeInfo
    const availableChains = [{ chainName: 'Ethereum' }] as Chain[]
    const { getByText } = render(<ShareView activeSafe={activeSafe} availableChains={availableChains} />)
    const shareButton = getByText('Share')
    fireEvent.press(shareButton)
    await waitFor(() => {
      expect(Share.open).toHaveBeenCalledWith({
        title: 'Your safe Address',
        message: activeSafe.address,
      })
    })
  })

  it('calls copyAndDispatchToast with safe address when copy button is pressed', () => {
    const activeSafe = { address: '0x123', chainId: '1' } as SafeInfo
    const availableChains = [{ chainName: 'Ethereum' }] as Chain[]
    const { getByText } = render(<ShareView activeSafe={activeSafe} availableChains={availableChains} />)
    const copyButton = getByText('Copy')
    fireEvent.press(copyButton)
    expect(mockCopyAndDispatchToast).toHaveBeenCalledWith(activeSafe.address)
  })

  it('opens the supported networks sheet when the chain row is pressed', () => {
    const activeSafe = { address: '0x123', chainId: '1' } as SafeInfo
    const availableChains = [{ chainName: 'Ethereum' }] as Chain[]
    const { getByTestId } = render(<ShareView activeSafe={activeSafe} availableChains={availableChains} />)
    fireEvent.press(getByTestId('supported-networks-button'))
    expect(mockPush).toHaveBeenCalledWith('/supported-networks')
  })

  it('closes the screen when the close button is pressed', () => {
    const activeSafe = { address: '0x123', chainId: '1' } as SafeInfo
    const availableChains = [{ chainName: 'Ethereum' }] as Chain[]
    const { getByTestId } = render(<ShareView activeSafe={activeSafe} availableChains={availableChains} />)
    fireEvent.press(getByTestId('share-close-button'))
    expect(mockBack).toHaveBeenCalledTimes(1)
  })
})
