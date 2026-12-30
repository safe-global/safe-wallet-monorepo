import { faker } from '@faker-js/faker'
import { getToken } from '@react-native-firebase/messaging'
import { Wallet } from 'ethers'
import { http, HttpResponse } from 'msw'
import { SiweMessage } from 'siwe'
import { createMockChain } from '@safe-global/test'
import { apiSliceWithChainsConfig, chainsAdapter } from '@safe-global/store/gateway/chains'
import { setBaseUrl } from '@safe-global/store/gateway/cgwClient'
import type { UpsertSubscriptionsDto } from '@safe-global/store/gateway/AUTO_GENERATED/notifications'
import { CONFIG_SERVICE_KEY, GATEWAY_URL } from '@/src/config/constants'
import { MissingWrappingKeyError } from '@/src/services/key-storage/errors'
import { addDelegate } from '@/src/store/delegatesSlice'
import { savePushToken, saveRegisteredPushToken, toggleAppNotifications } from '@/src/store/notificationsSlice'
import { addSafe, removeSafe } from '@/src/store/safesSlice'
import { setSafeSubscriptionStatus } from '@/src/store/safeSubscriptionsSlice'
import { setBackendStore } from '@/src/store/utils/singletonStore'
import { generateSafeOverview } from '@/src/tests/factories/safe'
import { server } from '@/src/tests/server'
import { createTestStore, type TestStore } from '@/src/tests/test-utils'
import type { Address } from '@/src/types/address'
import { getDelegateKeyId } from '@/src/utils/delegate'
import Logger from '@/src/utils/logger'
import { syncPushToken } from './pushTokenSync'
import { subscribeToRegularNotifications } from './operations'
import { registerSafe, unregisterSafe } from './registration'

const mockPrivateKeys = new Map<string, string>()
const mockKeyErrors = new Map<string, Error | undefined>()

jest.mock('@react-native-firebase/messaging', () => ({ getMessaging: jest.fn(), getToken: jest.fn() }))
jest.mock('@/src/hooks/useSign/useSign', () => ({
  getPrivateKey: async (keyId: string, options: { throwIfMissing?: boolean }) => {
    const { MissingStoredKeyError } = jest.requireActual('@/src/services/key-storage/errors')
    if (mockPrivateKeys.has(keyId)) {
      return mockPrivateKeys.get(keyId)
    }
    const error = mockKeyErrors.has(keyId) ? mockKeyErrors.get(keyId) : new MissingStoredKeyError()
    if (error && options.throwIfMissing) {
      throw error
    }
    return undefined
  },
}))
jest.mock('@/src/utils/logger')
jest.mock('@/src/utils/uuid', () => ({ convertToUuid: () => 'device-uuid' }))

type Registration = { safe: string; chainIds: string[]; token: string; signer: string | null }

const [NEW_TOKEN, OLD_TOKEN, NEWEST_TOKEN] = faker.helpers.uniqueArray(() => faker.string.alphanumeric(32), 3)

const randomAddress = () => faker.finance.ethereumAddress() as Address

describe('syncPushToken', () => {
  let store: TestStore
  let registrations: Registration[]
  let onRegister: (registration: Registration) => Response | undefined

  const serveGateway = () => {
    let signer: string | null = null

    server.use(
      http.get(`${GATEWAY_URL}/v1/auth/nonce`, () => HttpResponse.json({ nonce: faker.string.alphanumeric(16) })),
      http.post<never, { message: string }>(`${GATEWAY_URL}/v1/auth/verify`, async ({ request }) => {
        signer = new SiweMessage((await request.json()).message).address
        return new HttpResponse(null, { status: 200 })
      }),
      http.post(`${GATEWAY_URL}/v1/auth/logout`, () => {
        signer = null
        return new HttpResponse(null, { status: 200 })
      }),
      http.delete(`${GATEWAY_URL}/v2/notifications/subscriptions`, () => new HttpResponse(null, { status: 200 })),
      http.post<never, UpsertSubscriptionsDto>(`${GATEWAY_URL}/v2/register/notifications`, async ({ request }) => {
        const { cloudMessagingToken, safes } = await request.json()
        const registration = {
          safe: safes[0].address,
          chainIds: safes.map(({ chainId }) => chainId),
          token: cloudMessagingToken,
          signer,
        }
        const failure = onRegister(registration)
        if (failure) {
          return failure
        }
        registrations.push(registration)
        return new HttpResponse(null, { status: 200 })
      }),
    )
  }

  const loadChains = (...chainIds: string[]) =>
    store.dispatch(
      apiSliceWithChainsConfig.util.upsertQueryData(
        'getChainsConfigV2',
        CONFIG_SERVICE_KEY,
        chainsAdapter.setAll(
          chainsAdapter.getInitialState(),
          chainIds.map((chainId) => createMockChain({ chainId })),
        ),
      ),
    )

  const addSafeWithOwner = (owner: string = randomAddress()): Address => {
    const address = randomAddress()
    store.dispatch(addSafe({ address, info: { '1': generateSafeOverview({ address, owners: [owner] }) } }))
    return address
  }

  const addDelegateWithoutKey = (owner: string): Wallet => {
    const wallet = new Wallet(faker.string.hexadecimal({ length: 64 }))
    store.dispatch(
      addDelegate({
        ownerAddress: owner,
        delegateAddress: wallet.address,
        delegateInfo: { safe: null, delegate: wallet.address, delegator: owner, label: '' },
      }),
    )
    return wallet
  }

  const addDelegateWithKey = (owner: string): Wallet => {
    const wallet = addDelegateWithoutKey(owner)
    mockPrivateKeys.set(getDelegateKeyId(owner, wallet.address), wallet.privateKey)
    return wallet
  }

  const turnOff = (safeAddress: string, chainId: string) =>
    store.dispatch(setSafeSubscriptionStatus({ safeAddress, chainId, subscribed: false }))

  const registeredToken = () => store.getState().notifications.registeredFcmToken

  beforeEach(async () => {
    jest.clearAllMocks()
    mockPrivateKeys.clear()
    mockKeyErrors.clear()
    registrations = []
    onRegister = () => undefined
    setBaseUrl(GATEWAY_URL)
    store = createTestStore()
    setBackendStore(store)
    serveGateway()
    store.dispatch(toggleAppNotifications(true))
    jest.mocked(getToken).mockResolvedValue(NEW_TOKEN)
    await loadChains('1')
  })

  afterEach(() => {
    jest.useFakeTimers()
  })

  it('registers nothing when the token was already registered', async () => {
    addSafeWithOwner()
    store.dispatch(saveRegisteredPushToken(NEW_TOKEN))

    await syncPushToken()

    expect(registrations).toEqual([])
  })

  it('registers every Safe with a new token and remembers it', async () => {
    store.dispatch(saveRegisteredPushToken(OLD_TOKEN))
    const safes = [addSafeWithOwner(), addSafeWithOwner()]

    await syncPushToken()

    expect(registrations.map(({ safe, token }) => ({ safe, token }))).toEqual(
      safes.map((safe) => ({ safe, token: NEW_TOKEN })),
    )
    expect(registeredToken()).toBe(NEW_TOKEN)
  })

  it('registers every Safe when no token was registered before', async () => {
    const safe = addSafeWithOwner()

    await syncPushToken()

    expect(registrations.map((registration) => registration.safe)).toEqual([safe])
  })

  it('registers each delegate of a Safe with its own login', async () => {
    const owner = randomAddress()
    const delegates = [addDelegateWithKey(owner), addDelegateWithKey(owner)]
    addSafeWithOwner(owner)

    await syncPushToken()

    expect(registrations.map(({ signer }) => signer)).toEqual(delegates.map(({ address }) => address))
  })

  it('registers a Safe without a delegate without the login of the Safe before it', async () => {
    const owner = randomAddress()
    const delegate = addDelegateWithKey(owner)
    const safeWithDelegate = addSafeWithOwner(owner)
    const safeWithoutDelegate = addSafeWithOwner()

    await syncPushToken()

    expect(registrations.map(({ safe, signer }) => ({ safe, signer }))).toEqual([
      { safe: safeWithDelegate, signer: delegate.address },
      { safe: safeWithoutDelegate, signer: null },
    ])
  })

  it('tries again on the next start when the login of the Safe before could not be cleared', async () => {
    const owner = randomAddress()
    addDelegateWithKey(owner)
    const safeWithDelegate = addSafeWithOwner(owner)
    addSafeWithOwner()
    server.use(http.post(`${GATEWAY_URL}/v1/auth/logout`, () => new HttpResponse(null, { status: 500 })))

    await syncPushToken()

    expect(registrations.map(({ safe }) => safe)).toEqual([safeWithDelegate])
    expect(registeredToken()).toBeUndefined()
  })

  it('registers a Safe without a login when the delegate key is not on the device', async () => {
    const owner = randomAddress()
    addDelegateWithoutKey(owner)
    const safe = addSafeWithOwner(owner)

    await syncPushToken()

    expect(registrations).toEqual([{ safe, chainIds: ['1'], token: NEW_TOKEN, signer: null }])
  })

  it('registers a Safe without a login when the delegate key lost its wrapping key', async () => {
    const owner = randomAddress()
    const delegate = addDelegateWithoutKey(owner)
    mockKeyErrors.set(getDelegateKeyId(owner, delegate.address), new MissingWrappingKeyError(null))
    const safe = addSafeWithOwner(owner)

    await syncPushToken()

    expect(registrations).toEqual([{ safe, chainIds: ['1'], token: NEW_TOKEN, signer: null }])
    expect(registeredToken()).toBe(NEW_TOKEN)
  })

  it('tries again on the next start when a delegate key could not be read', async () => {
    const owner = randomAddress()
    const readableDelegate = addDelegateWithKey(owner)
    const unreadableDelegate = addDelegateWithoutKey(owner)
    mockKeyErrors.set(getDelegateKeyId(owner, unreadableDelegate.address), undefined)
    addSafeWithOwner(owner)

    await syncPushToken()

    expect(registrations.map(({ signer }) => signer)).toEqual([readableDelegate.address])
    expect(registeredToken()).toBeUndefined()
  })

  it('registers the other delegates of a Safe when one fails', async () => {
    const owner = randomAddress()
    const failingDelegate = addDelegateWithKey(owner)
    const otherDelegate = addDelegateWithKey(owner)
    addSafeWithOwner(owner)
    onRegister = ({ signer }) =>
      signer === failingDelegate.address ? new HttpResponse(null, { status: 500 }) : undefined

    await syncPushToken()

    expect(registrations.map(({ signer }) => signer)).toEqual([otherDelegate.address])
    expect(registeredToken()).toBeUndefined()
  })

  it('keeps each login apart when a Safe is added while the sync runs', async () => {
    const [syncedOwner, addedOwner] = [randomAddress(), randomAddress()]
    const syncedDelegate = addDelegateWithKey(syncedOwner)
    const addedDelegate = addDelegateWithKey(addedOwner)
    const syncedSafe = addSafeWithOwner(syncedOwner)
    const observedSafe = addSafeWithOwner()
    const sync = syncPushToken()
    const addedSafe = addSafeWithOwner(addedOwner)

    await Promise.all([sync, registerSafe(store, addedSafe, ['1'])])

    const signerBySafe = {
      [syncedSafe]: syncedDelegate.address,
      [observedSafe]: null,
      [addedSafe]: addedDelegate.address,
    }
    expect(registrations.map(({ safe, signer }) => [safe, signer])).toEqual(
      registrations.map(({ safe }) => [safe, signerBySafe[safe]]),
    )
    expect(new Set(registrations.map(({ safe }) => safe))).toEqual(new Set([syncedSafe, observedSafe, addedSafe]))
  })

  it('keeps each login apart when Safes without a delegate are registered while the sync runs', async () => {
    const owner = randomAddress()
    addDelegateWithKey(owner)
    addDelegateWithKey(owner)
    addSafeWithOwner(owner)
    store.dispatch(savePushToken(NEW_TOKEN))
    const sync = syncPushToken()
    const [addedSafe, cleanedUpSafe] = [randomAddress(), randomAddress()]

    await Promise.all([
      sync,
      registerSafe(store, addedSafe, ['1']),
      subscribeToRegularNotifications(cleanedUpSafe, ['1']),
    ])

    const observed = registrations.filter(({ safe }) => safe === addedSafe || safe === cleanedUpSafe)
    expect(observed.map(({ signer }) => signer)).toEqual([null, null])
  })

  it('leaves a Safe off on the gateway when the user turns it off while the sync runs', async () => {
    const owner = randomAddress()
    addDelegateWithKey(owner)
    addSafeWithOwner(owner)
    const turnedOffSafe = addSafeWithOwner(owner)
    let turningOff: Promise<void> | undefined
    onRegister = () => {
      turningOff ??= unregisterSafe(store, turnedOffSafe, ['1'])
      return undefined
    }

    await syncPushToken()
    await turningOff

    expect(store.getState().safeSubscriptions[turnedOffSafe]['1']).toBe(false)
    expect(registrations.map(({ safe }) => safe)).not.toContain(turnedOffSafe)
  })

  it('continues with the next Safe when a request hangs', async () => {
    const hangingSafe = addSafeWithOwner()
    const otherSafe = addSafeWithOwner()
    const requestHangs = Promise.withResolvers<string>()
    server.use(
      http.post<never, UpsertSubscriptionsDto>(`${GATEWAY_URL}/v2/register/notifications`, async ({ request }) => {
        const { safes } = await request.clone().json()
        if (safes[0].address !== hangingSafe) {
          return undefined
        }
        requestHangs.resolve(hangingSafe)
        return new Promise<never>(() => undefined)
      }),
    )

    const sync = syncPushToken()
    await requestHangs.promise
    jest.advanceTimersByTime(30_000)
    await sync

    expect(registrations.map(({ safe }) => safe)).toEqual([otherSafe])
    expect(registeredToken()).toBeUndefined()
  })

  it('continues with the next Safe when the body of the nonce response hangs', async () => {
    const owner = randomAddress()
    addDelegateWithKey(owner)
    addSafeWithOwner(owner)
    const observedSafe = addSafeWithOwner()
    const bodyHangs = Promise.withResolvers<boolean>()
    const endlessBody = new ReadableStream({ pull: () => bodyHangs.resolve(true) }, { highWaterMark: 0 })
    server.use(http.get(`${GATEWAY_URL}/v1/auth/nonce`, () => new HttpResponse(endlessBody, { status: 200 })))

    const sync = syncPushToken()
    await bodyHangs.promise
    await jest.advanceTimersByTimeAsync(30_000)
    await sync

    expect(registrations.map(({ safe }) => safe)).toEqual([observedSafe])
    expect(registeredToken()).toBeUndefined()
  })

  it('stops registering a Safe that is turned off between two of its delegates', async () => {
    const owner = randomAddress()
    const firstDelegate = addDelegateWithKey(owner)
    addDelegateWithKey(owner)
    const safe = addSafeWithOwner(owner)
    onRegister = () => {
      turnOff(safe, '1')
      return undefined
    }

    await syncPushToken()

    expect(registrations.map(({ signer }) => signer)).toEqual([firstDelegate.address])
    expect(store.getState().safeSubscriptions[safe]['1']).toBe(false)
  })

  it('leaves out a Safe that was turned off', async () => {
    const offSafe = addSafeWithOwner()
    const onSafe = addSafeWithOwner()
    turnOff(offSafe, '1')

    await syncPushToken()

    expect(registrations.map(({ safe }) => safe)).toEqual([onSafe])
    expect(store.getState().safeSubscriptions[offSafe]['1']).toBe(false)
  })

  it('leaves out only the chain that was turned off', async () => {
    await loadChains('1', '137')
    const safe = addSafeWithOwner()
    turnOff(safe, '1')

    await syncPushToken()

    expect(registrations.map(({ chainIds }) => chainIds)).toEqual([['137']])
    expect(store.getState().safeSubscriptions[safe]).toEqual({ '1': false, '137': true })
  })

  it('leaves out a Safe that is turned off while the sync runs', async () => {
    const firstSafe = addSafeWithOwner()
    const secondSafe = addSafeWithOwner()
    onRegister = () => {
      turnOff(secondSafe, '1')
      return undefined
    }

    await syncPushToken()

    expect(registrations.map(({ safe }) => safe)).toEqual([firstSafe])
  })

  it('leaves out a Safe that is removed while the sync runs', async () => {
    const firstSafe = addSafeWithOwner()
    const secondSafe = addSafeWithOwner()
    onRegister = () => {
      store.dispatch(removeSafe(secondSafe))
      return undefined
    }

    await syncPushToken()

    expect(registrations.map(({ safe }) => safe)).toEqual([firstSafe])
  })

  it('tries again on the next start when one Safe failed', async () => {
    const failingSafe = addSafeWithOwner()
    const otherSafe = addSafeWithOwner()
    onRegister = ({ safe }) => (safe === failingSafe ? new HttpResponse(null, { status: 500 }) : undefined)

    await syncPushToken()

    expect(registrations.map(({ safe }) => safe)).toEqual([otherSafe])
    expect(registeredToken()).toBeUndefined()

    onRegister = () => undefined
    await syncPushToken()

    expect(registrations.map(({ safe }) => safe)).toEqual([otherSafe, failingSafe, otherSafe])
    expect(registeredToken()).toBe(NEW_TOKEN)
  })

  it('retries a registration that hits the rate limit', async () => {
    jest.useFakeTimers({ advanceTimers: true })
    const safe = addSafeWithOwner()
    let isLimited = true
    onRegister = () => {
      const response = isLimited ? new HttpResponse(null, { status: 429 }) : undefined
      isLimited = false
      return response
    }

    await syncPushToken()

    expect(registrations.map((registration) => registration.safe)).toEqual([safe])
    expect(registeredToken()).toBe(NEW_TOKEN)
  })

  it('registers nothing when notifications are off for the app', async () => {
    addSafeWithOwner()
    store.dispatch(toggleAppNotifications(false))

    await syncPushToken()

    expect(registrations).toEqual([])
  })

  it('registers nothing when Firebase has no token', async () => {
    addSafeWithOwner()
    jest.mocked(getToken).mockResolvedValue('')

    await syncPushToken()

    expect(registrations).toEqual([])
    expect(registeredToken()).toBeUndefined()
  })

  it('registers nothing and remembers nothing while the chains are not loaded', async () => {
    await loadChains()
    addSafeWithOwner()

    await syncPushToken()

    expect(registrations).toEqual([])
    expect(registeredToken()).toBeUndefined()
  })

  it('finishes a running sync before it registers a newer token', async () => {
    const safes = [addSafeWithOwner(), addSafeWithOwner()]
    let refreshSync: Promise<void> | undefined
    onRegister = () => {
      if (!refreshSync) {
        jest.mocked(getToken).mockResolvedValue(NEWEST_TOKEN)
        refreshSync = syncPushToken()
      }
      return undefined
    }

    await syncPushToken()
    await refreshSync

    expect(registrations.map(({ safe, token }) => [safe, token])).toEqual([
      [safes[0], NEW_TOKEN],
      [safes[1], NEW_TOKEN],
      [safes[0], NEWEST_TOKEN],
      [safes[1], NEWEST_TOKEN],
    ])
    expect(registeredToken()).toBe(NEWEST_TOKEN)
  })

  it('keeps the token out of the logs', async () => {
    addSafeWithOwner()

    await syncPushToken()

    const logged = Object.values(jest.mocked(Logger)).flatMap((method) => jest.mocked(method).mock?.calls ?? [])
    expect(JSON.stringify(logged)).not.toContain(NEW_TOKEN)
  })
})
