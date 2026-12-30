import DeviceInfo from 'react-native-device-info'
import { SiweMessage } from 'siwe'
import type { Wallet, HDNodeWallet } from 'ethers'

import { NOTIFICATION_ACCOUNT_TYPE, ERROR_MSG } from '@/src/store/constants'
import { REGULAR_NOTIFICATIONS, OWNER_NOTIFICATIONS, withTimeout } from '@/src/utils/notifications'
import { cgwApi as authApi } from '@safe-global/store/gateway/AUTO_GENERATED/auth'
import { cgwApi as notificationsApi } from '@safe-global/store/gateway/AUTO_GENERATED/notifications'
import { convertToUuid } from '@/src/utils/uuid'
import { isAndroid, GATEWAY_URL } from '@/src/config/constants'
import Logger from '@/src/utils/logger'
import { getStore } from '@/src/store/utils/singletonStore'

const REQUEST_TIMEOUT_MS = 30_000

let lastSignerSession: Promise<unknown> = Promise.resolve()

/** Runs one operation at a time: the gateway takes the signer from the login cookie, which all calls share. */
const withSignerSession = <T>(operation: () => Promise<T>): Promise<T> => {
  const session = lastSignerSession.then(operation)
  lastSignerSession = session.catch(() => undefined)
  return session
}

/** Aborts a hanging request, so it can neither block the next signer session nor finish during it. */
const unwrapWithTimeout = async <T>(request: { abort: () => void; unwrap: () => Promise<T> }): Promise<T> => {
  const timer = setTimeout(() => request.abort(), REQUEST_TIMEOUT_MS)
  try {
    return await request.unwrap()
  } finally {
    clearTimeout(timer)
  }
}

const fetchNonce = async (): Promise<string | undefined> => {
  const response = await fetch(`${GATEWAY_URL}/v1/auth/nonce`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  })

  if (!response.ok) {
    throw new Error(`Failed to get nonce: ${response.status} ${response.statusText}`)
  }

  const { nonce } = await response.json()
  return nonce
}

export const getDeviceUuid = async () => {
  const deviceId = await DeviceInfo.getUniqueId()
  return convertToUuid(deviceId)
}

const getNotificationRegisterPayload = async ({
  signer,
  chainId,
}: {
  signer: Wallet | HDNodeWallet
  chainId: string
}) => {
  const nonce = await withTimeout(fetchNonce(), REQUEST_TIMEOUT_MS)

  if (!nonce) {
    throw new Error(ERROR_MSG)
  }

  const message = new SiweMessage({
    address: signer.address,
    chainId: Number(chainId),
    domain: 'global.safe.mobileapp',
    statement: 'Safe Wallet wants you to sign in with your Ethereum account',
    nonce,
    uri: 'https://safe.global',
    version: '1',
    issuedAt: new Date().toISOString(),
  })

  return { siweMessage: message.prepareMessage() }
}

export const authenticateSigner = async (signer: Wallet | HDNodeWallet | null, chainId: string) => {
  if (!signer) {
    return
  }

  const signerAddress = signer.address

  const { siweMessage } = await getNotificationRegisterPayload({ signer, chainId })
  const signature = await signer.signMessage(siweMessage)

  await unwrapWithTimeout(
    getStore().dispatch(
      authApi.endpoints.authVerifyV1.initiate({
        siweDto: { message: siweMessage, signature },
      }),
    ),
  )

  Logger.info('Authenticated signer', { signerAddress })
}

const clearSignerSession = () => unwrapWithTimeout(getStore().dispatch(authApi.endpoints.authLogoutV1.initiate()))

/**
 * Without a signer it logs out first, and fails if that fails: the cookie of an earlier signer would be sent otherwise.
 * `getCurrentChainIds` is read right before the request, as a Safe can be turned off while the call waits.
 */
export const registerForNotificationsOnBackEnd = ({
  safeAddress,
  signer,
  chainIds,
  getCurrentChainIds = () => chainIds,
  fcmToken,
  notificationAccountType,
}: {
  safeAddress: string
  signer: Wallet | HDNodeWallet | null
  chainIds: string[]
  getCurrentChainIds?: () => string[]
  fcmToken: string
  notificationAccountType: NOTIFICATION_ACCOUNT_TYPE
}): Promise<void> =>
  withSignerSession(async () => {
    const isOwner = notificationAccountType === NOTIFICATION_ACCOUNT_TYPE.OWNER
    const notificationTypes = isOwner ? OWNER_NOTIFICATIONS : REGULAR_NOTIFICATIONS
    const deviceUuid = await getDeviceUuid()

    await (signer ? authenticateSigner(signer, chainIds[0]) : clearSignerSession())

    const currentChainIds = getCurrentChainIds()
    if (currentChainIds.length === 0) {
      return
    }

    await unwrapWithTimeout(
      getStore().dispatch(
        notificationsApi.endpoints.notificationsUpsertSubscriptionsV2.initiate({
          upsertSubscriptionsDto: {
            cloudMessagingToken: fcmToken,
            safes: currentChainIds.map((chainId) => ({ chainId, address: safeAddress, notificationTypes })),
            deviceType: isAndroid ? 'ANDROID' : 'IOS',
            deviceUuid,
          },
        }),
      ),
    )
  })

export const unregisterForNotificationsOnBackEnd = async ({
  signer,
  safeAddress,
  chainIds,
}: {
  signer: Wallet | HDNodeWallet | null
  safeAddress: string
  chainIds: string[]
}) => {
  // Validate input parameters
  if (!chainIds || chainIds.length === 0) {
    Logger.warn('No chainIds provided for unregistering notifications', { safeAddress })
    return
  }

  const deviceUuid = await getDeviceUuid()

  // Ensure we have all required data
  if (!deviceUuid || !safeAddress) {
    throw new Error('Missing required parameters for unregistering notifications')
  }

  // Use the new bulk delete endpoint for better efficiency
  const subscriptions = chainIds.map((chainId) => ({
    chainId,
    deviceUuid,
    safeAddress,
  }))

  // Ensure we have valid subscriptions array
  if (!Array.isArray(subscriptions) || subscriptions.length === 0) {
    throw new Error('No valid subscriptions to delete')
  }

  const deleteAllSubscriptionsDto = {
    subscriptions,
  }

  Logger.info('Unregistering notifications for subscriptions', { deleteAllSubscriptionsDto })

  try {
    await withSignerSession(async () => {
      await authenticateSigner(signer, chainIds[0])
      await unwrapWithTimeout(
        getStore().dispatch(
          notificationsApi.endpoints.notificationsDeleteAllSubscriptionsV2.initiate({
            deleteAllSubscriptionsDto,
          }),
        ),
      )
    })
  } catch (error: unknown) {
    // Treat 404 errors as successful unregistration since the safe was already unsubscribed
    if (error && typeof error === 'object' && 'status' in error && error.status === 404) {
      Logger.info('Safe was already unsubscribed from notifications', { safeAddress, chainIds })
    } else {
      Logger.error('Failed to unregister notifications', { error, safeAddress, chainIds })
      throw error
    }
  }
}
