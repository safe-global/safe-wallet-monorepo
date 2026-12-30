import type * as ReactNativeModule from 'react-native'
import type React from 'react'
import { render } from '@/src/tests/test-utils'
import { AppSettingsContainer } from '../AppSettings.container'

// MenuView is a native component; render its children and expose actions as Pressables.
vi.mock('@react-native-menu/menu', async () => {
  const { Pressable, Text: RNText } = await vi.importActual<typeof ReactNativeModule>('react-native')
  return {
    MenuView: ({
      children,
      actions,
      onPressAction,
    }: {
      children: React.ReactNode
      actions: { id: string; title: string }[]
      onPressAction: (event: { nativeEvent: { event: string } }) => void
    }) => (
      <>
        {children}
        {actions.map((action) => (
          <Pressable
            key={action.id}
            testID={`menu-action-${action.id}`}
            onPress={() => onPressAction({ nativeEvent: { event: action.id } })}
          >
            <RNText>{action.title}</RNText>
          </Pressable>
        ))}
      </>
    ),
  }
})

vi.mock('expo-router', () => ({
  router: { push: vi.fn() },
}))

const mockGetBiometricsUIInfo = vi.fn(() => ({ label: 'Enable biometrics', icon: 'face-id' }))
vi.mock('@/src/hooks/useBiometrics', () => ({
  useBiometrics: () => ({
    toggleBiometrics: vi.fn(),
    promptBiometricsSetup: vi.fn(),
    isBiometricsEnabled: false,
    isLoading: false,
    getBiometricsUIInfo: mockGetBiometricsUIInfo,
  }),
}))

vi.mock('@/src/hooks/useNotificationManager', () => ({
  useNotificationManager: () => ({
    enableNotification: vi.fn(),
    disableNotification: vi.fn(),
    isLoading: false,
  }),
}))

describe('AppSettingsContainer', () => {
  it('renders the appearance menu with its testID so e2e theme selection stays anchored', () => {
    const { getByTestId } = render(<AppSettingsContainer />)

    expect(getByTestId('app-settings-appearance-button')).toBeTruthy()
  })
})
