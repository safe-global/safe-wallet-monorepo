import type * as NotificationsSliceModule from '@/store/notificationsSlice'
import type { Mock } from 'vitest'
import { renderHook } from '@/tests//test-utils'
import useSafeNotifications from '../../hooks/useSafeNotifications'
import useSafeInfo from '../../hooks/useSafeInfo'
import { showNotification } from '@/store/notificationsSlice'

// mock showNotification
vi.mock('@/store/notificationsSlice', async () => {
  const original = await vi.importActual<typeof NotificationsSliceModule>('@/store/notificationsSlice')
  return {
    ...original,
    showNotification: vi.fn(original.showNotification),
  }
})

// mock useSafeInfo
vi.mock('../../hooks/useSafeInfo')

// mock useIsSafeOwner
vi.mock('../../hooks/useIsSafeOwner', () => ({
  default: vi.fn(() => true),
}))

// mock router
vi.mock('next/router', () => ({
  useRouter: vi.fn(() => ({
    query: { safe: 'eth:0x123' },
  })),
}))

describe('useSafeNotifications', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Safe upgrade', () => {
    it('should show a notification when the Safe version is out of date', () => {
      // mock useSafeInfo to return a SafeInfo with an outdated version
      ;(useSafeInfo as Mock).mockReturnValue({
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
      ;(useSafeInfo as Mock).mockReturnValue({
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
      ;(useSafeInfo as Mock).mockReturnValue({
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
      ;(useSafeInfo as Mock).mockReturnValue({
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
