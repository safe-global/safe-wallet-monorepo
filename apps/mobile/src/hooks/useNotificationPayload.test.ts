import type { Mock } from 'vitest'
import { act, renderHook } from '@/src/tests/test-utils'
import { useNotificationPayload } from './useNotificationPayload'
import { useSiwe } from '@/src/hooks/useSiwe'
import { useDefinedActiveSafe } from '@/src/store/hooks/activeSafe'
import { Wallet } from 'ethers'
import type { RootState } from '@/src/store'
import type { SettingsState } from '@/src/store/settingsSlice'

// Keep these mocks as they're not part of the store
vi.mock('@/src/hooks/useSiwe')
vi.mock('@/src/store/hooks/activeSafe')
vi.mock('@/src/utils/logger')

describe('useNotificationPayload', () => {
  const mockCreateSiweMessage = vi.fn()
  const mockUseSiwe = useSiwe as Mock
  const mockUseDefinedActiveSafe = useDefinedActiveSafe as Mock

  // Create a proper initial store state for testing
  const initialStoreState: Partial<RootState> = {
    notifications: {
      isAppNotificationsEnabled: true,
      isDeviceNotificationsEnabled: false,
      fcmToken: null,
      remoteMessages: [],
      promptAttempts: 0,
      lastTimePromptAttempted: null,
    },
    settings: {
      onboardingVersionSeen: '1.0.0',
    } as SettingsState,
    safes: {},
  }

  beforeEach(() => {
    mockUseSiwe.mockReturnValue({ createSiweMessage: mockCreateSiweMessage })
    mockUseDefinedActiveSafe.mockReturnValue({ address: 'mockAddress', chainId: '1' })
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('throws an error if signer is missing', async () => {
    const { result } = renderHook(() => useNotificationPayload(), initialStoreState)

    await act(async () => {
      await expect(
        result.current.getNotificationRegisterPayload({
          signer: null as unknown as Wallet,
          chainId: '1',
        }),
      ).rejects.toThrow('registerForNotifications: Signer account not found')
    })
  })

  it('returns the correct payload', async () => {
    const mockSigner = Wallet.createRandom()
    mockCreateSiweMessage.mockReturnValue('mockSiweMessage')

    const { result } = renderHook(() => useNotificationPayload(), initialStoreState)
    let payload
    await act(async () => {
      payload = await result.current.getNotificationRegisterPayload({
        signer: mockSigner,
        chainId: '1',
      })
    })
    expect(payload).toEqual({
      siweMessage: 'mockSiweMessage',
    })
    expect(mockCreateSiweMessage).toHaveBeenCalled()
  })
})
