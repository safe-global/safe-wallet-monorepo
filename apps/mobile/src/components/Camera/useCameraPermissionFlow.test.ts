import { Linking } from 'react-native'
import { Camera } from 'react-native-vision-camera'
import { act, renderHook } from '@/src/tests/test-utils'
import { useCameraPermissionFlow } from './useCameraPermissionFlow'

vi.mock('react-native-vision-camera', () => ({
  Camera: {
    getCameraPermissionStatus: vi.fn(),
    requestCameraPermission: vi.fn(),
  },
}))

vi.mock('expo-router', () => ({
  useFocusEffect: vi.fn(),
}))

describe('useCameraPermissionFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(Linking, 'openSettings').mockResolvedValue(undefined)
    vi.mocked(Camera.getCameraPermissionStatus).mockReturnValue('not-determined')
  })

  it('seeds permission from Camera.getCameraPermissionStatus on mount', () => {
    vi.mocked(Camera.getCameraPermissionStatus).mockReturnValue('denied')

    const { result } = renderHook(() => useCameraPermissionFlow())

    expect(result.current.permission).toBe('denied')
  })

  it('updates permission state after requestPermission resolves', async () => {
    vi.mocked(Camera.requestCameraPermission).mockResolvedValue('granted')

    const { result } = renderHook(() => useCameraPermissionFlow())

    await act(async () => {
      await result.current.requestPermission()
    })

    expect(result.current.permission).toBe('granted')
  })

  it('does NOT call Linking.openSettings as a side effect of denial', async () => {
    vi.mocked(Camera.requestCameraPermission).mockResolvedValue('denied')

    const { result } = renderHook(() => useCameraPermissionFlow())

    await act(async () => {
      await result.current.requestPermission()
    })

    expect(result.current.permission).toBe('denied')
    expect(Linking.openSettings).not.toHaveBeenCalled()
  })

  it('opens Settings only when openSettings is called explicitly', () => {
    const { result } = renderHook(() => useCameraPermissionFlow())

    act(() => {
      result.current.openSettings()
    })

    expect(Linking.openSettings).toHaveBeenCalledTimes(1)
  })
})
