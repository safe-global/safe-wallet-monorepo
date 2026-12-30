import type { Mock } from 'vitest'
import { renderHook, act } from '@/src/tests/test-utils'
import Clipboard from '@react-native-clipboard/clipboard'
import { useToastController } from '@tamagui/toast'
import { useCopyAndDispatchToast } from './index'

vi.mock('@react-native-clipboard/clipboard', () => ({
  default: {
    setString: vi.fn(),
  },
}))

vi.mock('@tamagui/toast', () => ({
  useToastController: vi.fn(),
}))

describe('useCopyAndDispatchToast', () => {
  const mockShow = vi.fn()

  beforeEach(() => {
    ;(useToastController as Mock).mockReturnValue({
      show: mockShow,
    })
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('copies the provided value to the clipboard', () => {
    const { result } = renderHook(() => useCopyAndDispatchToast())
    const testValue = 'Test Clipboard Value'

    act(() => {
      result.current(testValue)
    })

    expect(Clipboard.setString).toHaveBeenCalledWith(testValue)
  })

  it('displays a toast message after copying', () => {
    const { result } = renderHook(() => useCopyAndDispatchToast())

    act(() => {
      result.current('Any Value')
    })

    expect(mockShow).toHaveBeenCalledWith('Address copied.', {
      native: false,
      duration: 2000,
    })
  })
})
