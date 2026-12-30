import type * as CoreModule from '@walletconnect/core'
import type * as LoggerModule from '@walletconnect/logger'
import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { Relayer, RELAYER_EVENTS } from '@walletconnect/core'
import { formatJsonRpcRequest, formatJsonRpcResult } from '@walletconnect/jsonrpc-utils'
import type { SessionTypes } from '@walletconnect/types'
import { generateRandomBytes32 } from '@walletconnect/utils'
import type { IWalletKit } from '@reown/walletkit'
import { server } from '@/tests/server'
import WalletConnectWallet from '../WalletConnectWallet'

const SDK_REQUEST_QUEUE_DELAY_MS = 1_000
const SLOWER_THAN_QUEUE_DELAY_MS = SDK_REQUEST_QUEUE_DELAY_MS + 500
const SETTLE_MS = 5 * SLOWER_THAN_QUEUE_DELAY_MS

const storage = { writeMs: SLOWER_THAN_QUEUE_DELAY_MS }

const mockSlowStorage = () => {
  const items = new Map<string, unknown>()
  const write = () => new Promise((resolve) => setTimeout(resolve, storage.writeMs))

  return {
    getKeys: async () => [...items.keys()],
    getEntries: async () => [...items.entries()],
    getItem: async (key: string) => items.get(key),
    setItem: async (key: string, value: unknown) => {
      await write()
      items.set(key, value)
    },
    removeItem: async (key: string) => {
      await write()
      items.delete(key)
    },
  }
}

const mockOwnStoragePrefix = (prefix: string) => `${prefix}${faker.string.alphanumeric(8)}`

vi.mock('@walletconnect/core', async () => {
  const actual = await vi.importActual<typeof CoreModule>('@walletconnect/core')
  const { pino } = await vi.importActual<typeof LoggerModule>('@walletconnect/logger')
  return {
    ...actual,
    Core: vi.fn(function (opts) {
      return new actual.Core({
        ...opts,
        customStoragePrefix: mockOwnStoragePrefix(opts.customStoragePrefix),
        storage: mockSlowStorage(),
        telemetryEnabled: false,
        logger: pino({ level: 'silent' }),
      })
    }),
  }
})

const CHAIN = 'eip155:11155111'
const METHOD = 'eth_sendTransaction'

const fakeSession = (topic: string): SessionTypes.Struct => {
  const metadata = { name: faker.company.name(), description: '', url: faker.internet.url(), icons: [] }
  const publicKey = () => faker.string.hexadecimal({ length: 64, prefix: '' })
  return {
    topic,
    pairingTopic: publicKey(),
    relay: { protocol: 'irn' },
    expiry: Math.floor(Date.now() / 1000) + 86_400,
    acknowledged: true,
    controller: publicKey(),
    namespaces: {
      eip155: {
        chains: [CHAIN],
        accounts: [`${CHAIN}:${faker.finance.ethereumAddress()}`],
        methods: [METHOD],
        events: [],
      },
    },
    requiredNamespaces: {},
    optionalNamespaces: {},
    self: { publicKey: publicKey(), metadata },
    peer: { publicKey: publicKey(), metadata },
    transportType: 'relay',
  } as unknown as SessionTypes.Struct
}

const walletConnectSdkInternals = (wallet: WalletConnectWallet) => {
  const walletKit = (wallet as unknown as { web3Wallet: IWalletKit }).web3Wallet

  return {
    disconnectFromNetwork: () => {
      vi.spyOn(walletKit.core.relayer, 'publish').mockResolvedValue(undefined)
      vi.spyOn(walletKit.core.relayer, 'confirmOnlineStateOrThrow').mockResolvedValue(undefined)
      vi.spyOn(walletKit.core.verify, 'resolve').mockResolvedValue({ origin: faker.internet.url() })
    },
    addSession: async (): Promise<string> => {
      const topic = await walletKit.core.crypto.setSymKey(generateRandomBytes32())
      await walletKit.engine.signClient.session.set(topic, fakeSession(topic))
      return topic
    },
    deliverRequest: async (topic: string, id: number) => {
      const request = formatJsonRpcRequest(
        'wc_sessionRequest',
        { request: { method: METHOD, params: [] }, chainId: CHAIN },
        id,
      )
      const message = await walletKit.core.crypto.encode(topic, request)
      walletKit.core.relayer.events.emit(RELAYER_EVENTS.message, { topic, message, publishedAt: Date.now() })
    },
    pendingIds: () => walletKit.getPendingSessionRequests().map((request) => request.id),
  }
}

const startWalletWithDApp = async () => {
  const wallet = new WalletConnectWallet()
  await wallet.init()
  const sdk = walletConnectSdkInternals(wallet)
  sdk.disconnectFromNetwork()
  const topic = await sdk.addSession()
  const handedOver: number[] = []
  wallet.onRequest((request) => handedOver.push(request.id))

  const sendRequest = (id: number) => sdk.deliverRequest(topic, id)
  const sendResponse = (id: number) =>
    wallet.sendSessionResponse(topic, formatJsonRpcResult(id, faker.string.hexadecimal({ length: 64 })))

  const receive = async (id: number) => {
    await sendRequest(id)
    await vi.advanceTimersByTimeAsync(SETTLE_MS)
  }

  const answer = async (id: number) => {
    await sendResponse(id)
    await vi.advanceTimersByTimeAsync(SETTLE_MS)
  }

  return { handedOver, receive, answer, sendRequest, sendResponse, waitingInSdk: sdk.pendingIds }
}

const requestId = () => faker.number.int({ min: 1, max: 2 ** 40 })

describe('WalletConnect SDK request queue when storage writes are slower than its 1 s queue delay', () => {
  beforeEach(() => {
    storage.writeMs = SLOWER_THAN_QUEUE_DELAY_MS
    vi.spyOn(Relayer.prototype, 'transportOpen').mockResolvedValue(undefined)
    server.use(http.post('https://pulse.walletconnect.org/*', () => HttpResponse.json({})))
  })

  it('does not hand over an answered request a second time (fixed in sign-client 2.21.4, walletconnect-monorepo#6778)', async () => {
    const dApp = await startWalletWithDApp()
    const id = requestId()

    await dApp.receive(id)
    await dApp.answer(id)

    expect(dApp.handedOver).toEqual([id])
  })

  it('hands over the next request after it answered one (fixed in sign-client 2.21.4, walletconnect-monorepo#6778)', async () => {
    const dApp = await startWalletWithDApp()
    const first = requestId()
    const next = requestId()

    await dApp.receive(first)
    await dApp.answer(first)
    await dApp.receive(next)

    expect(dApp.handedOver).toEqual([first, next])
  })

  it('SDK gap, still open: keeps a request that arrives while the answered one is being deleted, but never hands it over', async () => {
    const dApp = await startWalletWithDApp()
    const first = requestId()
    const next = requestId()
    await dApp.receive(first)

    storage.writeMs = 5 * SDK_REQUEST_QUEUE_DELAY_MS
    const responding = dApp.sendResponse(first)
    await vi.advanceTimersByTimeAsync(SDK_REQUEST_QUEUE_DELAY_MS + 200)
    storage.writeMs = 0
    await dApp.sendRequest(next)
    await vi.advanceTimersByTimeAsync(30 * SDK_REQUEST_QUEUE_DELAY_MS)
    await responding

    expect(dApp.waitingInSdk()).toEqual([next])
    expect(dApp.handedOver).toEqual([first])
  })
})
