import type { ListenerEffectAPI, TypedStartListening } from '@reduxjs/toolkit'
import { combineReducers, configureStore, createListenerMiddleware } from '@reduxjs/toolkit'
import {
  persistStore,
  persistReducer,
  createTransform,
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
} from 'redux-persist'
import { reduxStorage } from './storage'
import txHistory from './txHistorySlice'
import activeSafe from './activeSafeSlice'
import activeSigner from './activeSignerSlice'
import signers from './signersSlice'
import delegates from './delegatesSlice'
import myAccounts from './myAccountsSlice'
import notifications from './notificationsSlice'
import addressBook from './addressBookSlice'
import settings from './settingsSlice'
import safes from './safesSlice'
import safeSubscriptions from './safeSubscriptionsSlice'
import safesSettings from './safesSettingsSlice'
import biometrics from './biometricsSlice'
import pendingTxs from './pendingTxsSlice'
import estimatedFee from './estimatedFeeSlice'
import executionMethod from './executionMethodSlice'
import { cgwClient, setBaseUrl } from '@safe-global/store/gateway/cgwClient'
import { hypernativeApi } from '@safe-global/store/hypernative/hypernativeApi'
import { safenetCheckApi } from '@safe-global/store/safenet/safenetCheckApi'
import { safenetCheckSlice } from '@safe-global/store/safenet/safenetCheckSlice'
import devToolsEnhancer from 'redux-devtools-expo-dev-plugin'
import { GATEWAY_URL, isTestingEnv, CONFIG_SERVICE_KEY } from '../config/constants'
import { web3API } from './signersBalance'
import { createFilter } from '@safe-global/store/utils/persistTransformFilter'
import { setupMobileCookieHandling } from './utils/cookieHandling'
import notificationsMiddleware from './middleware/notifications'
import analyticsMiddleware from './middleware/analytics'
import notificationSyncMiddleware from './middleware/notificationSync'
import { migrate } from './migrations'
import { setBackendStore } from '@/src/store/utils/singletonStore'
import pendingTxsListeners from '@/src/store/middleware/pendingTxs'
import walletKitListeners from '@/src/features/WalletConnect/Wallet/store/walletKitListeners'
import signingState from './signingStateSlice'
import signerImportFlow from './signerImportFlowSlice'
import executingState from './executingStateSlice'
import draftTx from './draftTxSlice'
import toast from './toastSlice'
import walletKit, { walletKitSliceName } from '@/src/features/WalletConnect/Wallet/store/walletKitSlice'
import { withE2EReset } from './resetE2EState'

setBaseUrl(GATEWAY_URL)

// Set up mobile-specific cookie handling
setupMobileCookieHandling()

export const cgwClientFilter = createFilter(
  cgwClient.reducerPath,
  [`queries.getChainsConfigV2("${CONFIG_SERVICE_KEY}")`, 'config'],
  [`queries.getChainsConfigV2("${CONFIG_SERVICE_KEY}")`, 'config'],
)

type QueryEntry = { status?: string; data?: unknown } | undefined
type RtkQueryState = {
  queries?: Record<string, QueryEntry>
  [key: string]: unknown
}

// RTK Query persists status: 'pending' for in-flight requests. If the app is killed mid-refetch,
// the previous behavior deleted the whole entry on rehydrate — including the last successfully
// fetched data — which is how a transient backend outage wiped the cached chains. Instead, keep the
// data and mark the entry 'fulfilled' so it rehydrates as a settled cache hit rather than stuck
// fetching; the bootstrap force-refetch then refreshes it. Entries with no usable data are dropped
// so the query re-initiates on the next launch.
const hasUsableData = (data: unknown): boolean => {
  if (data === undefined || data === null) {
    return false
  }
  // Entity-adapter state (e.g. chains) is a non-null object even when empty; an empty list is not
  // "successful data", so treat it the same as no data.
  const ids = (data as { ids?: unknown[] }).ids
  return Array.isArray(ids) ? ids.length > 0 : true
}

export const sanitizePendingQueriesTransform = createTransform<RtkQueryState, RtkQueryState>(
  (inboundState) => inboundState,
  (outboundState) => {
    if (!outboundState?.queries) {
      return outboundState
    }

    const sanitizedQueries: Record<string, QueryEntry> = {}
    for (const [key, query] of Object.entries(outboundState.queries)) {
      if (query?.status === 'pending') {
        if (hasUsableData(query.data)) {
          sanitizedQueries[key] = { ...query, status: 'fulfilled' }
        }
        continue
      }
      sanitizedQueries[key] = query
    }

    return { ...outboundState, queries: sanitizedQueries }
  },
  { whitelist: [cgwClient.reducerPath] },
)

export const persistBlacklist = [
  web3API.reducerPath,
  'myAccounts',
  'estimatedFee',
  'executionMethod',
  'signingState',
  'signerImportFlow',
  'executingState',
  'draftTx',
  'toast',
  walletKitSliceName,
  // Safenet checks are read live from chain each session — never persist the
  // RTK Query cache or the pinned verdicts.
  safenetCheckSlice.name,
  safenetCheckApi.reducerPath,
  // Its query args hold the Hypernative Authorization value
  hypernativeApi.reducerPath,
]

export const persistTransforms = [cgwClientFilter, sanitizePendingQueriesTransform]

const persistConfig = {
  key: 'root',
  version: 3,
  storage: reduxStorage,
  blacklist: persistBlacklist,
  transforms: persistTransforms,
  migrate,
}

// Sessions/pending stay volatile (walletKit is in the root blacklist) and rehydrate from
// walletKit.getActiveSessions() on app start. We persist ONLY verifyByTopic so a session's
// verify badge survives a restart. The nested persistor is flushed by the parent persistStore.
export const walletKitPersistConfig = {
  key: walletKitSliceName,
  storage: reduxStorage,
  version: 1,
  whitelist: ['verifyByTopic'],
}
const persistedWalletKit = persistReducer(walletKitPersistConfig, walletKit)

const combinedReducer = combineReducers({
  txHistory,
  safes,
  activeSigner,
  activeSafe,
  notifications,
  addressBook,
  myAccounts,
  signers,
  delegates,
  settings,
  safesSettings,
  safeSubscriptions,
  biometrics,
  pendingTxs,
  estimatedFee,
  executionMethod,
  signingState,
  signerImportFlow,
  executingState,
  draftTx,
  toast,
  walletKit: persistedWalletKit,
  [safenetCheckSlice.name]: safenetCheckSlice.reducer,
  [web3API.reducerPath]: web3API.reducer,
  [cgwClient.reducerPath]: cgwClient.reducer,
  [hypernativeApi.reducerPath]: hypernativeApi.reducer,
  [safenetCheckApi.reducerPath]: safenetCheckApi.reducer,
})

export const rootReducer = withE2EReset(combinedReducer)

// Define the type for the root reducer
export type RootReducerState = ReturnType<typeof rootReducer>

// Use the persistReducer with the correct types
const persistedReducer = persistReducer<RootReducerState>(persistConfig, rootReducer)

export type AppStartListening = TypedStartListening<RootState, AppDispatch>
export type AppListenerEffectAPI = ListenerEffectAPI<RootState, AppDispatch>
export const listenerMiddlewareInstance = createListenerMiddleware<RootState>()
export const startAppListening = listenerMiddlewareInstance.startListening as AppStartListening

const listeners = [pendingTxsListeners, walletKitListeners]

export const makeStore = () =>
  configureStore({
    reducer: persistedReducer,
    devTools: false,
    middleware: (getDefaultMiddleware) => {
      listeners.forEach((listener) => listener(startAppListening))

      return getDefaultMiddleware({
        serializableCheck: {
          ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
          ignoredPaths: ['estimatedFee'],
          // this fixes the issue with non-serializable values in the app
          ignoredActionPaths: [
            'payload.maxFeePerGas',
            'payload.maxPriorityFeePerGas',
            'payload.gasLimit',
            'meta.baseQueryMeta.request',
            'meta.baseQueryMeta.response',
          ],
        },
      }).concat(
        cgwClient.middleware,
        web3API.middleware,
        hypernativeApi.middleware,
        safenetCheckApi.middleware,
        notificationsMiddleware,
        analyticsMiddleware,
        notificationSyncMiddleware,
        listenerMiddlewareInstance.middleware,
      )
    },

    enhancers: (getDefaultEnhancers) => {
      if (isTestingEnv) {
        return getDefaultEnhancers()
      }

      return getDefaultEnhancers().concat(devToolsEnhancer({ maxAge: 200 }))
    },
  })

export const store = makeStore()
// we are going around a circular dependency here
setBackendStore(store)

export const persistor = persistStore(store)

export type RootState = ReturnType<typeof rootReducer>
export type AppDispatch = typeof store.dispatch
export type AppStore = typeof store
