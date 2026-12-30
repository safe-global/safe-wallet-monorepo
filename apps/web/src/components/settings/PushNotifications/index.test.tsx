import type { MockedFunction } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@/tests/test-utils'
import { PushNotifications } from '.'
import useSafeInfo from '@/hooks/useSafeInfo'
import useIsSafeOwner from '@/hooks/useIsSafeOwner'
import { useIsMac } from '@/hooks/useIsMac'
import { useIsMobile } from '@safe-global/views/hooks/use-mobile'
import { useNotificationPreferences } from './hooks/useNotificationPreferences'
import { useNotificationRegistrations } from './hooks/useNotificationRegistrations'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { faker } from '@faker-js/faker'
import { WebhookType } from '@/service-workers/firebase-messaging/webhook-types'
import type { PushNotificationPreferences } from '@/services/push-notifications/preferences'

vi.mock('@/hooks/useSafeInfo')

vi.mock('@/hooks/useIsSafeOwner')

vi.mock('@/hooks/useIsMac')

vi.mock('@safe-global/views/hooks/use-mobile')

vi.mock('./hooks/useNotificationPreferences')

vi.mock('./hooks/useNotificationRegistrations')

vi.mock('@/components/common/CheckWalletWithPermission', () => ({
  default: ({ children }: { children: (isOk: boolean) => React.ReactNode }) => children(true),
}))

vi.mock('@/components/common/EthHashInfo', () => ({
  default: ({ address }: { address: string }) => <span>{address}</span>,
}))

vi.mock('@/components/new-safe/create/NetworkWarning', () => ({
  default: ({ action }: { action: string }) => <span>{action}</span>,
}))

vi.mock('@/components/notification-center/NotificationRenewal', () => ({
  default: () => null,
}))

type NotificationPreferenceMap = PushNotificationPreferences[keyof PushNotificationPreferences]['preferences']

const mockSafeAddress = faker.finance.ethereumAddress()
const notificationPreferences: NotificationPreferenceMap = {
  [WebhookType.EXECUTED_MULTISIG_TRANSACTION]: true,
  [WebhookType.INCOMING_ETHER]: true,
  [WebhookType.INCOMING_TOKEN]: true,
  [WebhookType.MODULE_TRANSACTION]: true,
  [WebhookType.CONFIRMATION_REQUEST]: true,
  [WebhookType.SAFE_CREATED]: false,
  [WebhookType._PENDING_MULTISIG_TRANSACTION]: true,
  [WebhookType._NEW_CONFIRMATION]: true,
  [WebhookType._OUTGOING_ETHER]: true,
  [WebhookType._OUTGOING_TOKEN]: true,
}

describe('PushNotifications', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(useSafeInfo as MockedFunction<typeof useSafeInfo>).mockReturnValue({
      safe: extendedSafeInfoBuilder()
        .with({ address: { value: mockSafeAddress } })
        .with({ chainId: '1' })
        .with({ deployed: true })
        .build(),
      safeAddress: mockSafeAddress,
      safeLoaded: true,
    } as ReturnType<typeof useSafeInfo>)
    ;(useIsSafeOwner as MockedFunction<typeof useIsSafeOwner>).mockReturnValue(true)
    ;(useIsMac as MockedFunction<typeof useIsMac>).mockReturnValue(false)
    ;(useIsMobile as MockedFunction<typeof useIsMobile>).mockReturnValue(false)
    ;(useNotificationPreferences as MockedFunction<typeof useNotificationPreferences>).mockReturnValue({
      uuid: 'uuid',
      getAllPreferences: vi.fn(() => ({
        [`1:${mockSafeAddress}`]: {
          chainId: '1',
          safeAddress: mockSafeAddress,
          preferences: notificationPreferences,
        },
      })),
      getPreferences: vi.fn(() => notificationPreferences),
      updatePreferences: vi.fn(),
      createPreferences: vi.fn(),
      deletePreferences: vi.fn(),
      deleteAllChainPreferences: vi.fn(),
      _getAllPreferenceEntries: vi.fn(),
      _deleteManyPreferenceKeys: vi.fn(),
      getChainPreferences: vi.fn(),
    } as ReturnType<typeof useNotificationPreferences>)
    ;(useNotificationRegistrations as MockedFunction<typeof useNotificationRegistrations>).mockReturnValue({
      registerNotifications: vi.fn(),
      unregisterSafeNotifications: vi.fn(),
      unregisterDeviceNotifications: vi.fn(),
    } as ReturnType<typeof useNotificationRegistrations>)
  })

  it('renders push notification settings', () => {
    render(<PushNotifications />)

    expect(screen.getByText('Push notifications')).toBeInTheDocument()
    expect(screen.getByTestId('notifications-switch')).toBeChecked()
    expect(screen.getByLabelText('Incoming transactions')).toBeInTheDocument()
    expect(screen.getByLabelText('Outgoing transactions')).toBeInTheDocument()
    expect(screen.getByText('Confirmation requests')).toBeInTheDocument()
  })

  it('disables the switch for a Safe that is not deployed yet', () => {
    ;(useSafeInfo as MockedFunction<typeof useSafeInfo>).mockReturnValue({
      safe: extendedSafeInfoBuilder()
        .with({ address: { value: mockSafeAddress } })
        .with({ chainId: '1' })
        .with({ deployed: false })
        .build(),
      safeAddress: mockSafeAddress,
      safeLoaded: true,
    } as ReturnType<typeof useSafeInfo>)

    render(<PushNotifications />)

    expect(screen.getByTestId('notifications-switch')).toHaveAttribute('aria-disabled', 'true')
  })

  it('registers the Safe when the switch is toggled on', async () => {
    ;(useNotificationPreferences as MockedFunction<typeof useNotificationPreferences>).mockReturnValue({
      uuid: 'uuid',
      getAllPreferences: vi.fn(() => ({})),
      getPreferences: vi.fn(() => undefined),
      updatePreferences: vi.fn(),
      createPreferences: vi.fn(),
      deletePreferences: vi.fn(),
      deleteAllChainPreferences: vi.fn(),
      _getAllPreferenceEntries: vi.fn(),
      _deleteManyPreferenceKeys: vi.fn(),
      getChainPreferences: vi.fn(),
    } as unknown as ReturnType<typeof useNotificationPreferences>)

    const registerNotificationsMock = vi.fn().mockResolvedValue(true)
    ;(useNotificationRegistrations as MockedFunction<typeof useNotificationRegistrations>).mockReturnValue({
      registerNotifications: registerNotificationsMock,
      unregisterSafeNotifications: vi.fn(),
      unregisterDeviceNotifications: vi.fn(),
    } as ReturnType<typeof useNotificationRegistrations>)

    render(<PushNotifications />)

    const notificationsSwitch = screen.getByTestId('notifications-switch')
    expect(notificationsSwitch).not.toBeChecked()

    fireEvent.click(notificationsSwitch)

    await waitFor(() => {
      expect(registerNotificationsMock).toHaveBeenCalledWith({ '1': [mockSafeAddress] })
    })
  })
})
