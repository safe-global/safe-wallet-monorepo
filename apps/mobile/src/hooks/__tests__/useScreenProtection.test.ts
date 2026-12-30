import { renderHook } from '@testing-library/react-native'
import { useScreenProtection } from '../useScreenProtection'

// Mock dependencies
vi.mock('expo-router', () => ({
  useFocusEffect: vi.fn(),
}))

vi.mock('react-native-capture-protection', () => ({
  CaptureProtection: {
    prevent: vi.fn(),
    allow: vi.fn(),
  },
}))

vi.mock('@/src/store/hooks', () => ({
  useAppSelector: vi.fn(),
}))

vi.mock('@/src/store/settingsSlice', () => ({
  selectScreenProtectionDisabled: vi.fn(),
}))

const mockUseFocusEffect = (await import('expo-router')).useFocusEffect
const mockCaptureProtection = (await import('react-native-capture-protection')).CaptureProtection
const { useAppSelector } = await import('@/src/store/hooks')

describe('useScreenProtection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useAppSelector).mockReturnValue(false)
  })

  it('should call useFocusEffect with correct parameters', () => {
    renderHook(() => useScreenProtection())

    expect(mockUseFocusEffect).toHaveBeenCalledTimes(1)
    expect(mockUseFocusEffect).toHaveBeenCalledWith(expect.any(Function))
  })

  it('should prevent screen capture when focused', () => {
    renderHook(() => useScreenProtection())

    // Get the focus effect callback
    const focusEffectCallback = vi.mocked(mockUseFocusEffect).mock.calls[0][0]

    // Execute the focus effect callback
    focusEffectCallback()

    expect(mockCaptureProtection.prevent).toHaveBeenCalledTimes(1)
    expect(mockCaptureProtection.prevent).toHaveBeenCalledWith({
      screenshot: true,
      record: true,
      appSwitcher: true,
    })
  })

  it('should allow screen capture when cleanup is called', () => {
    renderHook(() => useScreenProtection())

    // Get the focus effect callback
    const focusEffectCallback = vi.mocked(mockUseFocusEffect).mock.calls[0][0]

    // Execute the focus effect callback and get cleanup function
    const cleanup = focusEffectCallback()

    // Execute cleanup
    cleanup?.()

    expect(mockCaptureProtection.allow).toHaveBeenCalledTimes(1)
  })

  it('should use custom options when provided', () => {
    const customOptions = {
      screenshot: false,
      record: true,
      appSwitcher: false,
    }

    renderHook(() => useScreenProtection(customOptions))

    // Get the focus effect callback
    const focusEffectCallback = vi.mocked(mockUseFocusEffect).mock.calls[0][0]

    // Execute the focus effect callback
    focusEffectCallback()

    expect(mockCaptureProtection.prevent).toHaveBeenCalledTimes(1)
    expect(mockCaptureProtection.prevent).toHaveBeenCalledWith(customOptions)
  })

  it('should skip screen protection when screenProtectionDisabled is true', () => {
    vi.mocked(useAppSelector).mockReturnValue(true)

    renderHook(() => useScreenProtection())

    const focusEffectCallback = vi.mocked(mockUseFocusEffect).mock.calls[0][0]
    const cleanup = focusEffectCallback()

    expect(mockCaptureProtection.prevent).not.toHaveBeenCalled()
    expect(cleanup).toBeUndefined()
  })
})
