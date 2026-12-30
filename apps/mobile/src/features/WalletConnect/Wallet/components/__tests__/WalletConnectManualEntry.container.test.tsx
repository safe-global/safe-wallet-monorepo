import { act, fireEvent, render, waitFor } from '@/src/tests/test-utils'
import { WalletConnectManualEntryContainer } from '../WalletConnectManualEntry.container'

const VALID_URI = 'wc:7f6e9a3c@2?relay-protocol=irn&symKey=abc'
const mockDismiss = vi.fn()
const mockPair = vi.fn()

vi.mock('expo-router', () => ({ useRouter: () => ({ dismiss: mockDismiss }) }))
vi.mock('../../walletKit', () => ({ getWalletKit: () => Promise.resolve({ pair: mockPair }) }))

describe('WalletConnectManualEntryContainer', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPair.mockResolvedValue(undefined)
  })

  it('pairs the entered URI and dismisses both the manual entry and the scanner on success', async () => {
    const { getByPlaceholderText, getByTestId } = render(<WalletConnectManualEntryContainer />)
    fireEvent.changeText(getByPlaceholderText('wc:…'), VALID_URI)
    fireEvent.press(getByTestId('wc-manual-pair'))
    await waitFor(() => expect(mockPair).toHaveBeenCalledWith({ uri: VALID_URI }))
    await waitFor(() => expect(mockDismiss).toHaveBeenCalledWith(2))
  })

  it('shows a friendly pairing error and does not navigate on failure', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(vi.fn())
    mockPair.mockRejectedValueOnce(new Error("No matching key. session topic doesn't exist"))
    const { getByPlaceholderText, getByTestId, getByText } = render(<WalletConnectManualEntryContainer />)
    fireEvent.changeText(getByPlaceholderText('wc:…'), VALID_URI)
    fireEvent.press(getByTestId('wc-manual-pair'))
    await waitFor(() => expect(getByText('Failed to pair. Please try again.')).toBeTruthy())
    expect(mockDismiss).not.toHaveBeenCalled()
    errorSpy.mockRestore()
  })

  it('shows a timeout error and does not navigate when pairing does not resolve in time', async () => {
    vi.useFakeTimers()
    mockPair.mockImplementationOnce(() => new Promise<void>(() => undefined)) // never resolves
    const { getByPlaceholderText, getByTestId, getByText } = render(<WalletConnectManualEntryContainer />)
    fireEvent.changeText(getByPlaceholderText('wc:…'), VALID_URI)
    await act(async () => {
      fireEvent.press(getByTestId('wc-manual-pair'))
    })

    act(() => {
      vi.advanceTimersByTime(10_000)
    })

    expect(getByText('Connection timed out. Try again.')).toBeTruthy()
    expect(mockDismiss).not.toHaveBeenCalled()
    vi.useRealTimers()
  })
})
