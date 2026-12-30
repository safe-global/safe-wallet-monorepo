import { act, renderHook, waitFor } from '@/src/tests/test-utils'
import type { Code } from 'react-native-vision-camera'
import { useWalletConnectScan } from '../useWalletConnectScan'

const VALID_URI = 'wc:7f6e9a3c@2?relay-protocol=irn&symKey=abc'

const mockBack = vi.fn()
const mockPair = vi.fn()

vi.mock('expo-router', async () => {
  const mockedReact = await import('react')
  return {
    useRouter: () => ({ back: mockBack }),
    // Run the focus callback once on mount, run its cleanup on unmount.
    useFocusEffect: (cb: () => undefined | (() => void)) => {
      const React = mockedReact
      React.useEffect(cb, [])
    },
  }
})

vi.mock('@/src/components/Camera', () => ({
  useCameraPermissionFlow: () => ({
    permission: 'granted',
    requestPermission: vi.fn(),
    openSettings: vi.fn(),
  }),
}))

vi.mock('../../walletKit', () => ({
  getWalletKit: () => Promise.resolve({ pair: mockPair }),
}))

const codes = (value?: string): Code[] => [{ value } as Code]

describe('useWalletConnectScan', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPair.mockResolvedValue(undefined)
  })

  it('starts in scanning with the camera active when permission is granted', () => {
    const { result } = renderHook(() => useWalletConnectScan())
    expect(result.current.status).toBe('scanning')
    expect(result.current.isCameraActive).toBe(true)
  })

  it('pairs a valid wc: URI and navigates back on success', async () => {
    const { result } = renderHook(() => useWalletConnectScan())

    act(() => {
      result.current.onScan(codes(VALID_URI))
    })

    expect(result.current.status).toBe('connecting')
    expect(result.current.isCameraActive).toBe(false)
    await waitFor(() => expect(mockPair).toHaveBeenCalledWith({ uri: VALID_URI }))
    await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1))
  })

  it('shows "Unrecognised QR code" for a non-wc QR', () => {
    const { result } = renderHook(() => useWalletConnectScan())

    act(() => {
      result.current.onScan(codes('https://example.com'))
    })

    expect(result.current.status).toBe('error')
    expect(result.current.errorMessage).toBe('Unrecognised QR code')
    expect(result.current.isCameraActive).toBe(false)
    expect(mockPair).not.toHaveBeenCalled()
  })

  it('delegates a non-wc code to onAddressScanned and stays scanning when handled', () => {
    const onAddressScanned = vi.fn(() => true)
    const { result } = renderHook(() => useWalletConnectScan({ onAddressScanned }))

    act(() => {
      result.current.onScan(codes('eth:0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'))
    })

    expect(onAddressScanned).toHaveBeenCalledWith('eth:0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045')
    expect(result.current.status).toBe('scanning')
    expect(result.current.errorMessage).toBe('')
    expect(mockPair).not.toHaveBeenCalled()
  })

  it('ignores follow-up frames once an address scan has been handed off', () => {
    const onAddressScanned = vi.fn(() => true)
    const { result } = renderHook(() => useWalletConnectScan({ onAddressScanned }))
    const address = codes('eth:0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045')

    act(() => {
      result.current.onScan(address)
    })
    act(() => {
      result.current.onScan(address)
    })

    expect(onAddressScanned).toHaveBeenCalledTimes(1)
  })

  it('shows "Unrecognised QR code" when onAddressScanned does not handle the code', () => {
    const onAddressScanned = vi.fn(() => false)
    const { result } = renderHook(() => useWalletConnectScan({ onAddressScanned }))

    act(() => {
      result.current.onScan(codes('not-an-address'))
    })

    expect(onAddressScanned).toHaveBeenCalledWith('not-an-address')
    expect(result.current.status).toBe('error')
    expect(result.current.errorMessage).toBe('Unrecognised QR code')
  })

  it('does not consult onAddressScanned for a wc: URI', () => {
    const onAddressScanned = vi.fn(() => true)
    const { result } = renderHook(() => useWalletConnectScan({ onAddressScanned }))

    act(() => {
      result.current.onScan(codes(VALID_URI))
    })

    expect(onAddressScanned).not.toHaveBeenCalled()
    expect(result.current.status).toBe('connecting')
  })

  it('shows a friendly error message on failure instead of the raw pair() error', async () => {
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockPair.mockRejectedValueOnce(new Error("No matching key. session topic doesn't exist"))
    const { result } = renderHook(() => useWalletConnectScan())

    act(() => {
      result.current.onScan(codes(VALID_URI))
    })

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.errorMessage).toBe('Failed to pair. Please try again.')
    expect(mockBack).not.toHaveBeenCalled()
    errorSpy.mockRestore()
  })

  it('goes to error on the 10s timeout and ignores a late pair() resolve', async () => {
    vi.useFakeTimers()
    let resolvePair: () => void = () => undefined
    mockPair.mockImplementationOnce(() => new Promise<void>((res) => (resolvePair = res)))

    const { result } = renderHook(() => useWalletConnectScan())
    act(() => {
      result.current.onScan(codes(VALID_URI))
    })
    expect(result.current.status).toBe('connecting')

    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    expect(result.current.status).toBe('error')
    expect(result.current.errorMessage).toBe('Connection timed out. Try again.')

    // A late resolve must not navigate back.
    await act(async () => {
      resolvePair()
      await Promise.resolve()
    })
    expect(mockBack).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('resets to scanning on Try again', () => {
    const { result } = renderHook(() => useWalletConnectScan())
    act(() => {
      result.current.onScan(codes('not-a-wc-uri'))
    })
    expect(result.current.status).toBe('error')

    act(() => {
      result.current.onTryAgain()
    })
    expect(result.current.status).toBe('scanning')
    expect(result.current.errorMessage).toBe('')
    expect(result.current.isCameraActive).toBe(true)
  })

  it('does not navigate when the hook unmounts before pair() resolves', async () => {
    let resolvePair: () => void = () => undefined
    mockPair.mockImplementationOnce(() => new Promise<void>((res) => (resolvePair = res)))

    const { result, unmount } = renderHook(() => useWalletConnectScan())
    act(() => {
      result.current.onScan(codes(VALID_URI))
    })
    expect(result.current.status).toBe('connecting')

    unmount()

    await act(async () => {
      resolvePair()
      await Promise.resolve()
    })
    expect(mockBack).not.toHaveBeenCalled()
  })

  it('keeps the camera paused while the tab is inactive', () => {
    const { result } = renderHook(() => useWalletConnectScan({ isActive: false }))
    expect(result.current.status).toBe('scanning')
    expect(result.current.isCameraActive).toBe(false)
  })

  it('pauses and resumes the camera when isActive toggles, preserving status', () => {
    const { result, rerender } = renderHook((props?: { isActive: boolean }) => useWalletConnectScan(props))
    expect(result.current.isCameraActive).toBe(true)

    act(() => {
      rerender({ isActive: false })
    })
    expect(result.current.isCameraActive).toBe(false)
    expect(result.current.status).toBe('scanning')

    act(() => {
      rerender({ isActive: true })
    })
    expect(result.current.isCameraActive).toBe(true)
  })

  it('ignores a second scan while a pair is in flight', async () => {
    let resolvePair: () => void = () => undefined
    mockPair.mockImplementationOnce(() => new Promise<void>((res) => (resolvePair = res)))

    const { result } = renderHook(() => useWalletConnectScan())
    act(() => {
      result.current.onScan(codes(VALID_URI))
    })
    act(() => {
      result.current.onScan(codes(VALID_URI))
    })

    await act(async () => {
      resolvePair()
      await Promise.resolve()
    })
    expect(mockPair).toHaveBeenCalledTimes(1)
  })
})
