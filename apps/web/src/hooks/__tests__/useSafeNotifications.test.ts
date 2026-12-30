import { renderHook } from '@/tests//test-utils'
import useSafeNotifications from '../../hooks/useSafeNotifications'
import useSafeInfo from '../../hooks/useSafeInfo'
import { showNotification } from '@/store/notificationsSlice'

// mock showNotification
jest.mock('@/store/notificationsSlice', () => {
  const original = jest.requireActual('@/store/notificationsSlice')
  return {
    ...original,
    showNotification: jest.fn(original.showNotification),
  }
})

// mock useSafeInfo
jest.mock('../../hooks/useSafeInfo')

// mock useIsSafeOwner
jest.mock('../../hooks/useIsSafeOwner', () => ({
  __esModule: true,
  default: jest.fn(() => true),
}))

// mock router
jest.mock('next/router', () => ({
  useRouter: jest.fn(() => ({
    query: { safe: 'eth:0x123' },
  })),
}))

describe('useSafeNotifications', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('Safe upgrade', () => {
    it('forgets an expired dismissal and keeps the ones of other Safes', () => {
      const STORAGE_KEY = 'SAFE_v2__dismissUpdateSafe'
      const chainId = '1'
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ [chainId]: { '0x123': 1, '0x456': 1 } }))
      ;(useSafeInfo as jest.Mock).mockReturnValue({
        safe: { chainId, implementation: { value: '0x234' }, version: '1.4.1', address: { value: '0x123' } },
        safeAddress: '0x123',
      })

      renderHook(() => useSafeNotifications())

      expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '')).toEqual({ [chainId]: { '0x456': 1 } })
      window.localStorage.removeItem(STORAGE_KEY)
    })

    it('should show a notification when the Safe version is out of date', () => {
      // mock useSafeInfo to return a SafeInfo with an outdated version
      ;(useSafeInfo as jest.Mock).mockReturnValue({
        safe: {
          implementation: { value: '0x234' },
          implementationVersionState: 'OUTDATED',
          version: '1.1.1',
          address: { value: '0x123' },
        },
        safeAddress: '0x123',
      })

      // render the hook
      const { result } = renderHook(() => useSafeNotifications())

      // check that the notification was shown
      expect(result.current).toBeUndefined()
      expect(showNotification).toHaveBeenCalledWith({
        variant: 'warning',
        message: `Your Safe account version 1.1.1 is out of date. Please update it.`,
        groupKey: 'safe-outdated-version',
        link: {
          href: {
            pathname: '/settings/setup',
            query: { safe: 'eth:0x123' },
          },
          title: 'Update Safe account',
        },
        onClose: expect.anything(),
      })
    })

    it('should show a notification for legacy Safes', () => {
      // mock useSafeInfo to return a SafeInfo with an outdated version
      ;(useSafeInfo as jest.Mock).mockReturnValue({
        safe: {
          implementation: { value: '0x234' },
          implementationVersionState: 'OUTDATED',
          version: '0.0.1',
          address: { value: '0x123' },
        },
        safeAddress: '0x123',
      })

      // render the hook
      const { result } = renderHook(() => useSafeNotifications())

      // check that the notification was shown
      expect(result.current).toBeUndefined()
      expect(showNotification).toHaveBeenCalledWith({
        variant: 'warning',
        message: `Safe account version 0.0.1 is not supported by this web app anymore. You can update your Safe account via the CLI.`,
        groupKey: 'safe-outdated-version',
        link: {
          href: 'https://github.com/5afe/safe-cli',
          title: 'Get CLI',
        },
        onClose: expect.anything(),
      })
    })

    it('should not show a notification when the Safe version is up to date', () => {
      ;(useSafeInfo as jest.Mock).mockReturnValue({
        safe: {
          implementation: { value: '0x234' },
          implementationVersionState: 'UP_TO_DATE',
          version: '1.3.0',
          address: { value: '0x123' },
        },
      })

      // render the hook
      const { result } = renderHook(() => useSafeNotifications())

      // check that the notification was shown
      expect(result.current).toBeUndefined()
      expect(showNotification).not.toHaveBeenCalled()
    })

    it('should not show a notification for a non-critical outdated version (>= 1.3.0)', () => {
      ;(useSafeInfo as jest.Mock).mockReturnValue({
        safe: {
          implementation: { value: '0x234' },
          implementationVersionState: 'OUTDATED',
          version: '1.3.0',
          address: { value: '0x123' },
          chainId: '1',
        },
        safeAddress: '0x123',
      })

      const { result } = renderHook(() => useSafeNotifications())

      expect(result.current).toBeUndefined()
      expect(showNotification).not.toHaveBeenCalled()
    })
  })
})
