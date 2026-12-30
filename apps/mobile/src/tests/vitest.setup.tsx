import type * as ExpoFontModule from 'expo-font'
import type * as ReactNativeKeychainModule from 'react-native-keychain'
import type * as ReduxPersistModule from 'redux-persist'
import type * as ReactNativeModule from 'react-native'
import type * as ReactModule from 'react'
import type React from 'react'

// Testing Library keeps the timers it finds when it loads, so it must load before the fake clock
import '@testing-library/react-native'

import { server } from './server'
import { snapshotSerializer } from './snapshotSerializer'

vi.useFakeTimers()

vi.mock('react-native-permissions', () => import('react-native-permissions/mock'))

/**
 *  This mock is necessary because useFonts is async and we get an error
 *  Warning: An update to FontProvider inside a test was not wrapped in act(...)
 */
vi.mock('expo-font', () => ({
  useFonts: () => [true],
  isLoaded: () => true,
}))

// @expo/vector-icons renders no icon until its font is loaded
const { loadAsync } = await vi.importActual<typeof ExpoFontModule>('expo-font')
await loadAsync({ SafeIcons: { uri: 'safe-icons.ttf' } })

vi.mock('@/src/navigation/useScrollableHeader', () => ({
  useScrollableHeader: () => ({
    handleScroll: vi.fn(),
  }),
}))

vi.mock('react-native-device-crypto', () => ({
  default: {
    getOrCreateAsymmetricKey: vi.fn(),
    getOrCreateSymmetricKey: vi.fn(),
    encrypt: vi.fn(),
    decrypt: vi.fn(),
    deleteKey: vi.fn(),
    authenticateWithBiometry: vi.fn(),
  },
}))

vi.mock('react-native-keychain', async () => {
  const actual = await vi.importActual<typeof ReactNativeKeychainModule>('react-native-keychain')
  let password: string | null = null
  return {
    ...actual,
    getSupportedBiometryType: vi.fn(),
    setGenericPassword: vi.fn((_user, newPassword: string) => {
      password = newPassword
      return Promise.resolve(password)
    }),
    getGenericPassword: vi.fn(() =>
      Promise.resolve({
        password,
      }),
    ),
    resetGenericPassword: vi.fn(() => {
      password = null
      Promise.resolve(null)
    }),
  }
})

vi.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: vi.fn(),
  setOptions: vi.fn(),
  hideAsync: vi.fn(),
}))

vi.mock('redux-persist', async () => {
  const real = await vi.importActual<typeof ReduxPersistModule>('redux-persist')
  return {
    ...real,
    persistReducer: vi.fn().mockImplementation((_, reducers) => reducers),
  }
})
vi.mock('redux-devtools-expo-dev-plugin', () => ({
  default: () => vi.fn(),
}))

vi.mock('@react-native-firebase/messaging', () => {
  const module = () => {
    return {
      getToken: vi.fn(() => Promise.resolve('fcmToken')),
      deleteToken: vi.fn(() => Promise.resolve()),
      subscribeToTopic: vi.fn(),
      unsubscribeFromTopic: vi.fn(),
      hasPermission: vi.fn(() => Promise.resolve(module.AuthorizationStatus.AUTHORIZED)),
      requestPermission: vi.fn(() => Promise.resolve(module.AuthorizationStatus.AUTHORIZED)),
      setBackgroundMessageHandler: vi.fn(() => Promise.resolve()),
      isDeviceRegisteredForRemoteMessages: vi.fn(() => Promise.resolve(false)),
      registerDeviceForRemoteMessages: vi.fn(() => Promise.resolve('registered')),
      unregisterDeviceForRemoteMessages: vi.fn(() => Promise.resolve('unregistered')),
      onMessage: vi.fn(),
      onTokenRefresh: vi.fn(),
    }
  }

  module.AuthorizationStatus = {
    NOT_DETERMINED: -1,
    DENIED: 0,
    AUTHORIZED: 1,
    PROVISIONAL: 2,
  }

  return { default: module }
})

vi.mock('@notifee/react-native', () => import('@notifee/react-native/jest-mock'))

vi.mock('@gorhom/bottom-sheet', async () => {
  const reactNative = await vi.importActual<typeof ReactNativeModule>('react-native')
  const { useState, forwardRef, useImperativeHandle } = await vi.importActual<typeof ReactModule>('react')
  const { View, ScrollView, TouchableOpacity: RNTouchableOpacity } = reactNative
  const MockBottomSheetComponent = forwardRef(
    (
      {
        children,
        backdropComponent: Backdrop,
        backgroundComponent: Background,
      }: { backgroundComponent: React.FC<unknown>; backdropComponent: React.FC<unknown>; children: React.ReactNode },
      ref: React.ForwardedRef<unknown>,
    ) => {
      const [isOpened, setIsOpened] = useState(false)

      // Exposing some imperative methods to the parent.
      useImperativeHandle(ref, () => ({
        // Add methods here that can be accessed using the ref from parent
        present: () => {
          setIsOpened(true)
        },
        dismiss: () => {
          setIsOpened(false)
        },
      }))

      return isOpened ? (
        <>
          <Backdrop /> <Background />
          {children}
        </>
      ) : null
    },
  )

  MockBottomSheetComponent.displayName = 'MockBottomSheetComponent'

  return {
    default: View,
    BottomSheetFooter: View,
    BottomSheetFooterContainer: View,
    BottomSheetModal: MockBottomSheetComponent,
    BottomSheetModalProvider: View,
    BottomSheetView: View,
    BottomSheetScrollView: ScrollView,
    TouchableOpacity: RNTouchableOpacity,
    useBottomSheetModal: () => ({
      dismiss: () => {
        return null
      },
    }),
    // Matches the unsafe variant of the real hook outside a sheet
    useBottomSheetInternal: () => null,
  }
})

vi.mock('@react-native-clipboard/clipboard', () => ({
  default: {
    setString: vi.fn(),
    getString: vi.fn(),
  },
}))

vi.mock('react-native-nitro-modules', () => ({
  NitroModules: {
    createHybridObject: vi.fn(),
  },
}))

vi.mock('react-native-mmkv', () => {
  const store = new Map<string, string | number | boolean>()
  const mmkvMock = {
    set: vi.fn((key: string, value: string | number | boolean) => store.set(key, value)),
    getString: vi.fn((key: string) => store.get(key) as string | undefined),
    getNumber: vi.fn((key: string) => store.get(key) as number | undefined),
    getBoolean: vi.fn((key: string) => store.get(key) as boolean | undefined),
    remove: vi.fn((key: string) => store.delete(key)),
    clearAll: vi.fn(() => store.clear()),
    getAllKeys: vi.fn(() => [...store.keys()]),
  }
  return {
    createMMKV: vi.fn(() => ({ ...mmkvMock })),
  }
})

vi.mock('react-native-quick-crypto', () => ({
  default: {
    randomBytes: vi.fn((size) => Buffer.alloc(size)),
    createHash: vi.fn(() => ({
      update: vi.fn().mockReturnThis(),
      digest: vi.fn(() => Buffer.from('mockedHash')),
    })),
    pbkdf2Sync: vi.fn(() => Buffer.alloc(32)),
    createCipheriv: vi.fn(() => ({
      update: vi.fn(() => Buffer.from([])),
      final: vi.fn(() => Buffer.from([])),
      getAuthTag: vi.fn(() => Buffer.alloc(16)),
      setAuthTag: vi.fn(),
    })),
    createDecipheriv: vi.fn(() => ({
      update: vi.fn(() => Buffer.from([])),
      final: vi.fn(() => Buffer.from([])),
      setAuthTag: vi.fn(),
    })),
  },
  randomBytes: vi.fn((size) => Buffer.alloc(size)),
  createHash: vi.fn(() => ({
    update: vi.fn().mockReturnThis(),
    digest: vi.fn(() => Buffer.from('mockedHash')),
  })),
  pbkdf2Sync: vi.fn(() => Buffer.alloc(32)),
  createCipheriv: vi.fn(() => ({
    update: vi.fn(() => Buffer.from([])),
    final: vi.fn(() => Buffer.from([])),
    getAuthTag: vi.fn(() => Buffer.alloc(16)),
    setAuthTag: vi.fn(),
  })),
  createDecipheriv: vi.fn(() => ({
    update: vi.fn(() => Buffer.from([])),
    final: vi.fn(() => Buffer.from([])),
    setAuthTag: vi.fn(),
  })),
}))

// Mock the logger globally for all tests
vi.mock('@/src/utils/logger', () => ({
  default: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    trace: vi.fn(),
    setLevel: vi.fn(),
    shouldLog: vi.fn(),
  },
  LogLevel: {
    TRACE: 0,
    INFO: 1,
    WARN: 2,
    ERROR: 3,
  },
}))

vi.mock('@react-native-firebase/analytics', () => {
  const mockAnalytics = {
    logEvent: vi.fn(() => Promise.resolve()),
    setAnalyticsCollectionEnabled: vi.fn(() => Promise.resolve()),
    setUserId: vi.fn(() => Promise.resolve()),
    setUserProperty: vi.fn(() => Promise.resolve()),
    setUserProperties: vi.fn(() => Promise.resolve()),
    resetAnalyticsData: vi.fn(() => Promise.resolve()),
    setDefaultEventParameters: vi.fn(() => Promise.resolve()),
    setSessionTimeoutDuration: vi.fn(() => Promise.resolve()),
  }

  return {
    default: () => mockAnalytics,
    getAnalytics: vi.fn(() => mockAnalytics),
    firebase: {
      analytics: vi.fn(() => mockAnalytics),
    },
  }
})

vi.mock('@react-native-firebase/crashlytics', () => {
  const mockCrashlytics = {
    crash: vi.fn(() => Promise.resolve()),
    log: vi.fn(() => Promise.resolve()),
    recordError: vi.fn(() => Promise.resolve()),
    setAttribute: vi.fn(() => Promise.resolve()),
    setAttributes: vi.fn(() => Promise.resolve()),
    setUserId: vi.fn(() => Promise.resolve()),
    setCrashlyticsCollectionEnabled: vi.fn(() => Promise.resolve()),
    checkForUnsentReports: vi.fn(() => Promise.resolve(false)),
    deleteUnsentReports: vi.fn(() => Promise.resolve()),
    didCrashOnPreviousExecution: vi.fn(() => Promise.resolve(false)),
    sendUnsentReports: vi.fn(() => Promise.resolve()),
    setCustomKey: vi.fn(() => Promise.resolve()),
  }

  return {
    default: () => mockCrashlytics,
    getCrashlytics: vi.fn(() => mockCrashlytics),
    firebase: {
      crashlytics: vi.fn(() => mockCrashlytics),
    },
  }
})

// Applies the manual mocks in __mocks__
vi.mock('react-native-capture-protection')
vi.mock('react-native-collapsible-tab-view')

vi.mock('@datadog/mobile-react-native', () => import('@datadog/mobile-react-native/jest'))
vi.mock('expo-datadog', () => import('@datadog/mobile-react-native/jest'))

expect.addSnapshotSerializer(snapshotSerializer)

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
