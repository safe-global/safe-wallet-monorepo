// Platform polyfills live in src/platform/polyfills.ts, imported first in index.js.
import { Stack } from 'expo-router'
import 'react-native-reanimated'
import { SafeThemeProvider } from '@/src/theme/provider/safeTheme'
import { Provider } from 'react-redux'
import { persistor, store } from '@/src/store'
import { PersistGate } from 'redux-persist/integration/react'
import { isStorybookEnv, CONFIG_SERVICE_KEY } from '@/src/config/constants'
import { apiSliceWithChainsConfig } from '@safe-global/store/gateway/chains'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet'
import { PortalProvider } from '@tamagui/portal'
import { NotificationsProvider } from '@/src/context/NotificationsContext'
import { SafeToastProvider } from '@/src/theme/provider/toastProvider'
import { configureReanimatedLogger, ReanimatedLogLevel } from 'react-native-reanimated'
import { OnboardingHeader } from '@/src/features/Onboarding/components/OnboardingHeader'
import { getDefaultScreenOptions } from '@/src/navigation/hooks/utils'
import { NavigationGuardHOC } from '@/src/navigation/NavigationGuardHOC'
import { TestCtrls } from '@/src/tests/e2e-maestro/components/TestCtrls'
import Logger, { LogLevel } from '@/src/utils/logger'
import { useInitWeb3 } from '@/src/hooks/useInitWeb3'
import { useInitSafeCoreSDK } from '@/src/hooks/coreSDK/useInitSafeCoreSDK'
import NotificationsService from '@/src/services/notifications/NotificationService'
import { syncNotificationExtensionData } from '@/src/services/notifications/store-sync/sync'
import { useScreenTracking } from '@/src/hooks/useScreenTracking'
import { useAnalytics } from '@/src/hooks/useAnalytics'
import { DataFetchProvider } from '../theme/provider/DataFetchProvider'
import { config, actions } from '@/src/platform/security'
import { useFreeRasp } from 'freerasp-react-native'
import { SafeStatusBar } from '@/src/theme/SafeStatusBar'
import { useNotificationHandler } from '@/src/hooks/useNotificationHandler'
import { usePushTokenSync } from '@/src/hooks/usePushTokenSync'
import { usePendingTxsMonitor } from '../hooks/usePendingTxsMonitor'
import { SigningMonitor } from '@/src/components/SigningMonitor'
import { ExecutingMonitor } from '@/src/components/ExecutingMonitor'
import { ToastMonitor } from '@/src/components/ToastMonitor'
import { useDatadogConsent } from '@/src/hooks/useDatadogConsent'
import { DatadogWrapper } from '@/src/providers/DatadogWrapper'
import { AppKitInitializer } from '@/src/features/WalletConnect/Signer/components/AppKitInitializer'
import { WalletKitController } from '@/src/features/WalletConnect/Wallet/WalletKitController'

Logger.setLevel(__DEV__ ? LogLevel.TRACE : LogLevel.ERROR)
// Initialize all notification handlers
NotificationsService.initializeNotificationHandlers()

configureReanimatedLogger({
  level: ReanimatedLogLevel.warn,
  strict: false,
})

const HooksInitializer = () => {
  useInitWeb3()
  useInitSafeCoreSDK()
  useAnalytics() // Tracks activeSafe changes, but only once analytics is enabled in GetStarted screen
  useDatadogConsent() // Restores DD tracking consent from persisted settings
  useNotificationHandler()
  usePushTokenSync()
  usePendingTxsMonitor()
  return null
}

persistor.subscribe(() => {
  const { bootstrapped } = persistor.getState()
  if (bootstrapped) {
    // The chain config is persisted in the store, but might be outdated.
    store.dispatch(
      apiSliceWithChainsConfig.endpoints.getChainsConfigV2.initiate(CONFIG_SERVICE_KEY, { forceRefetch: true }),
    )

    // Run initial notification extension sync after store is rehydrated
    syncNotificationExtensionData(store)
  }
})

const transparentModalOptions = {
  headerShown: false,
  presentation: 'transparentModal' as const,
  animation: 'fade' as const,
}

const hiddenHeaderModalOptions = {
  headerShown: false,
  presentation: 'modal' as const,
  title: '',
}

function NavigationStack() {
  return (
    <Stack
      screenOptions={({ navigation }) => ({
        ...getDefaultScreenOptions(navigation.goBack),
      })}
    >
      <Stack.Screen name="onboarding" options={{ header: OnboardingHeader }} />
      <Stack.Screen name="get-started" options={transparentModalOptions} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="(import-accounts)" options={{ headerShown: false, presentation: 'modal' }} />
      <Stack.Screen name="sign-transaction" options={{ headerShown: false }} />
      <Stack.Screen name="execute-transaction" options={{ headerShown: false }} />
      <Stack.Screen name="pending-transactions" options={{ headerShown: true, title: '' }} />
      <Stack.Screen name="notifications-center" options={{ headerShown: true, title: '' }} />
      <Stack.Screen name="notifications-settings" options={{ headerShown: true, title: '' }} />
      <Stack.Screen name="transaction-parameters" options={{ headerShown: true, title: 'Transaction Details' }} />
      <Stack.Screen name="transaction-actions" options={{ headerShown: true, title: '' }} />
      <Stack.Screen name="action-details" options={{ headerShown: true, title: '' }} />
      <Stack.Screen name="history-transaction-details" options={{ headerShown: true, title: 'Transaction details' }} />
      <Stack.Screen name="address-book" options={{ headerShown: true, title: '' }} />
      <Stack.Screen name="contact" options={{ headerShown: true, title: '' }} />
      <Stack.Screen name="signers" options={{ headerShown: false }} />
      <Stack.Screen name="import-signers" options={{ headerShown: false }} />
      <Stack.Screen name="(send)" options={{ headerShown: false }} />
      <Stack.Screen name="wallet-connect-scan" options={{ headerShown: false, presentation: 'modal' }} />
      <Stack.Screen name="wallet-connect-manual" options={{ headerShown: true, title: '' }} />
      <Stack.Screen name="connected-apps" options={{ headerShown: true, title: '' }} />
      <Stack.Screen name="safe-shield-details-sheet" options={transparentModalOptions} />
      <Stack.Screen name="import-data" options={{ headerShown: false }} />
      <Stack.Screen name="app-settings" options={{ headerShown: true, title: '' }} />
      <Stack.Screen name="conflict-transaction-sheet" options={transparentModalOptions} />
      <Stack.Screen name="accounts-sheet" options={transparentModalOptions} />
      <Stack.Screen name="networks-sheet" options={transparentModalOptions} />
      <Stack.Screen name="supported-networks" options={transparentModalOptions} />
      <Stack.Screen name="confirmations-sheet" options={transparentModalOptions} />
      <Stack.Screen name="change-signer-sheet" options={transparentModalOptions} />
      <Stack.Screen name="change-estimated-fee-sheet" options={transparentModalOptions} />
      <Stack.Screen name="edit-approval-sheet" options={transparentModalOptions} />
      <Stack.Screen name="how-to-execute-sheet" options={transparentModalOptions} />
      <Stack.Screen name="notifications-opt-in" options={hiddenHeaderModalOptions} />
      <Stack.Screen name="biometrics-opt-in" options={hiddenHeaderModalOptions} />
      <Stack.Screen name="confirm-transaction" options={{ title: 'Confirm transaction' }} />
      <Stack.Screen name="review-and-confirm" options={{ title: 'Review and confirm' }} />
      <Stack.Screen name="review-and-execute" options={{ title: 'Review and execute' }} />
      <Stack.Screen name="currency" options={{ headerShown: true, title: 'Currency' }} />
      <Stack.Screen name="share" options={{ headerShown: false, presentation: 'modal' }} />
      <Stack.Screen name="manage-tokens-sheet" options={transparentModalOptions} />
      <Stack.Screen name="protocol-detail-sheet" options={transparentModalOptions} />
      <Stack.Screen name="signing-error" options={{ headerShown: false, presentation: 'modal' }} />
      <Stack.Screen name="signing-success" options={{ headerShown: false, presentation: 'modal' }} />
      <Stack.Screen name="execution-error" options={{ headerShown: false, presentation: 'modal' }} />
      <Stack.Screen name="execution-success" options={{ headerShown: false, presentation: 'modal' }} />
      <Stack.Screen name="+not-found" />
    </Stack>
  )
}

function RootLayout() {
  useFreeRasp(config, actions)
  useScreenTracking()

  return (
    <DatadogWrapper>
      <GestureHandlerRootView>
        <KeyboardProvider>
          <Provider store={store}>
            <DataFetchProvider>
              <NotificationsProvider>
                <PortalProvider shouldAddRootHost>
                  <PersistGate loading={null} persistor={persistor}>
                    <AppKitInitializer>
                      <SafeThemeProvider>
                        <BottomSheetModalProvider>
                          <SafeToastProvider>
                            <NavigationGuardHOC>
                              <HooksInitializer />
                              <SigningMonitor />
                              <ExecutingMonitor />
                              <ToastMonitor />
                              <TestCtrls />
                              <NavigationStack />
                              <SafeStatusBar />
                              <WalletKitController />
                            </NavigationGuardHOC>
                          </SafeToastProvider>
                        </BottomSheetModalProvider>
                      </SafeThemeProvider>
                    </AppKitInitializer>
                  </PersistGate>
                </PortalProvider>
              </NotificationsProvider>
            </DataFetchProvider>
          </Provider>
        </KeyboardProvider>
      </GestureHandlerRootView>
    </DatadogWrapper>
  )
}

import StorybookUI from '../../.storybook'

export default isStorybookEnv ? StorybookUI : RootLayout
