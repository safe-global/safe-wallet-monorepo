import type { HDNodeWallet, Wallet } from 'ethers'
import { getPrivateKey } from '@/src/hooks/useSign/useSign'
import {
  BiometryInvalidationError,
  MissingStoredKeyError,
  MissingWrappingKeyError,
} from '@/src/services/key-storage/errors'
import type { Address } from '@/src/types/address'
import { selectAllChainsIds } from '@/src/store/chains'
import { selectAllDelegatesForSafeOwners } from '@/src/store/delegatesSlice'
import {
  saveRegisteredPushToken,
  selectAppNotificationStatus,
  selectRegisteredFCMToken,
} from '@/src/store/notificationsSlice'
import { selectAllSafes, selectSafeInfo } from '@/src/store/safesSlice'
import { selectSafeSubscriptionStatus, setSafeSubscriptionStatus } from '@/src/store/safeSubscriptionsSlice'
import { getStore } from '@/src/store/utils/singletonStore'
import Logger from '@/src/utils/logger'
import { getDelegateKeyId } from '@/src/utils/delegate'
import { getSigner, notificationChannels, withTimeout } from '@/src/utils/notifications'
import { withRateLimitRetry } from '@/src/utils/retry'
import { registerForNotificationsOnBackEnd } from './backend'
import FCMService from './FCMService'
import NotificationService from './NotificationService'
import { getNotificationAccountType } from './registration'

const getSubscribedChainIds = (safeAddress: Address): string[] => {
  const state = getStore().getState()
  if (!selectAppNotificationStatus(state) || !selectSafeInfo(state, safeAddress)) {
    return []
  }
  return selectAllChainsIds(state).filter(
    (chainId) => selectSafeSubscriptionStatus(state, safeAddress, chainId) !== false,
  )
}

type Signer = Wallet | HDNodeWallet

const isKeyLost = (error: unknown): boolean =>
  error instanceof MissingStoredKeyError ||
  error instanceof MissingWrappingKeyError ||
  error instanceof BiometryInvalidationError

const readDelegateSigner = async (delegate: { owner: string; delegateAddress: string }): Promise<Signer | null> => {
  const keyId = getDelegateKeyId(delegate.owner, delegate.delegateAddress)
  try {
    const privateKey = await getPrivateKey(keyId, { requireAuthentication: false, throwIfMissing: true })
    if (!privateKey) {
      throw new Error('The delegate key could not be read')
    }
    return getSigner(privateKey)
  } catch (error) {
    if (isKeyLost(error)) {
      return null
    }
    throw error
  }
}

const registerSigner = (safeAddress: Address, signer: Signer | null, fcmToken: string): Promise<void> =>
  withRateLimitRetry(async () => {
    const chainIds = getSubscribedChainIds(safeAddress)
    if (chainIds.length === 0) {
      return
    }

    await registerForNotificationsOnBackEnd({
      safeAddress,
      signer,
      chainIds,
      getCurrentChainIds: () => getSubscribedChainIds(safeAddress),
      fcmToken,
      notificationAccountType: getNotificationAccountType(safeAddress).accountType,
    })
  })

const registerSafeWithToken = async (safeAddress: Address, fcmToken: string): Promise<void> => {
  const delegates = selectAllDelegatesForSafeOwners(getStore().getState(), safeAddress)
  const keyReads = await Promise.allSettled(delegates.map(readDelegateSigner))
  const signers = keyReads.flatMap((read) => (read.status === 'fulfilled' && read.value ? [read.value] : []))
  const errors: unknown[] = keyReads.flatMap((read) => (read.status === 'rejected' ? [read.reason] : []))

  for (const signer of signers.length > 0 ? signers : [null]) {
    try {
      await registerSigner(safeAddress, signer, fcmToken)
    } catch (error) {
      errors.push(error)
    }
  }

  if (errors.length > 0) {
    throw errors[0]
  }

  getSubscribedChainIds(safeAddress).forEach((chainId) =>
    getStore().dispatch(setSafeSubscriptionStatus({ safeAddress, chainId, subscribed: true })),
  )
}

const registerAllSafesWithToken = async (fcmToken: string): Promise<boolean> => {
  let isEverySafeRegistered = true

  for (const safeAddress of Object.keys(selectAllSafes(getStore().getState())) as Address[]) {
    try {
      await registerSafeWithToken(safeAddress, fcmToken)
    } catch (error) {
      isEverySafeRegistered = false
      Logger.error(`Failed to register Safe ${safeAddress} with the new push token`, error)
    }
  }

  return isEverySafeRegistered
}

const registerSafesIfTokenChanged = async (): Promise<void> => {
  const { getState, dispatch } = getStore()
  if (!selectAppNotificationStatus(getState()) || selectAllChainsIds(getState()).length === 0) {
    return
  }

  const fcmToken = await FCMService.initNotification()
  if (!fcmToken || fcmToken === selectRegisteredFCMToken(getState())) {
    return
  }

  await withTimeout(NotificationService.createChannel(notificationChannels[0]), 5000)

  if (await registerAllSafesWithToken(fcmToken)) {
    dispatch(saveRegisteredPushToken(fcmToken))
  }
}

let lastSync: Promise<void> = Promise.resolve()

/** Never rejects. Calls run one after another, and each reads the newest token when it starts. */
export const syncPushToken = (): Promise<void> => {
  lastSync = lastSync
    .then(registerSafesIfTokenChanged)
    .catch((error) => Logger.error('Failed to sync the push token', error))
  return lastSync
}
