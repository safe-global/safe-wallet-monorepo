import { act, renderHook } from '@/src/tests/test-utils'
import { onTokenRefresh } from '@react-native-firebase/messaging'
import { syncPushToken } from '@/src/services/notifications/pushTokenSync'
import { usePushTokenSync } from './usePushTokenSync'

jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: jest.fn(),
  onTokenRefresh: jest.fn(),
}))
jest.mock('@/src/services/notifications/pushTokenSync', () => ({ syncPushToken: jest.fn() }))

const mockOnTokenRefresh = jest.mocked(onTokenRefresh)
const mockSyncPushToken = jest.mocked(syncPushToken)

describe('usePushTokenSync', () => {
  const unsubscribe = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
    mockOnTokenRefresh.mockReturnValue(unsubscribe)
  })

  it('syncs the push token once on start', () => {
    const { rerender } = renderHook(() => usePushTokenSync())

    rerender({})

    expect(mockSyncPushToken).toHaveBeenCalledTimes(1)
  })

  it('syncs the push token again when Firebase gives a new one', () => {
    renderHook(() => usePushTokenSync())
    const [, onNewToken] = mockOnTokenRefresh.mock.calls[0]

    act(() => {
      onNewToken('new-token')
    })

    expect(mockSyncPushToken).toHaveBeenCalledTimes(2)
  })

  it('stops listening for new tokens on unmount', () => {
    const { unmount } = renderHook(() => usePushTokenSync())

    unmount()

    expect(unsubscribe).toHaveBeenCalledTimes(1)
  })
})
