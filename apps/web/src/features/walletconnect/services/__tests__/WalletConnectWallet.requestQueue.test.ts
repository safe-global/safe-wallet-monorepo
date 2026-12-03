import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { Relayer, RELAYER_EVENTS } from '@walletconnect/core'
import { formatJsonRpcRequest, formatJsonRpcResult } from '@walletconnect/jsonrpc-utils'
import type { SessionTypes } from '@walletconnect/types'
import { generateRandomBytes32 } from '@walletconnect/utils'
import type { IWalletKit } from '@reown/walletkit'
import { server } from '@/tests/server'
import WalletConnectWallet from '../WalletConnectWallet'

const STORAGE_WRITE_MS = 1_500

const mockSlowStorage = () => {
  const items = new Map<string, unknown>()
  const write = () => new Promise((resolve) => setTimeout(resolve, STORAGE_WRITE_MS))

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

jest.mock('@walletconnect/core', () => {
  const actual = jest.requireActual('@walletconnect/core')
  return {
    ...actual,
    Core: jest.fn(
      (opts) =>
        new actual.Core({
          ...opts,
          customStoragePrefix: mockOwnStoragePrefix(opts.customStoragePrefix),
          storage: mockSlowStorage(),
          telemetryEnabled: false,
        }),
    ),
  }
})

const CHAIN = 'eip155:11155111'
const METHOD = 'eth_sendTransaction'

const sdkOf = (wallet: WalletConnectWallet) => (wallet as unknown as { web3Wallet: IWalletKit }).web3Wallet

const disconnectFromNetwork = (walletKit: IWalletKit) => {
  jest.spyOn(walletKit.core.relayer, 'publish').mockResolvedValue(undefined)
  jest.spyOn(walletKit.core.relayer, 'confirmOnlineStateOrThrow').mockResolvedValue(undefined)
  jest.spyOn(walletKit.core.verify, 'resolve').mockResolvedValue({ origin: faker.internet.url() })
}

const connectDApp = async (walletKit: IWalletKit): Promise<string> => {
  const topic = await walletKit.core.crypto.setSymKey(generateRandomBytes32())
  const metadata = { name: faker.company.name(), description: '', url: faker.internet.url(), icons: [] }
  const publicKey = () => faker.string.hexadecimal({ length: 64, prefix: '' })
  const session = {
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
  await walletKit.engine.signClient.session.set(topic, session)
  return topic
}

const startWalletWithDApp = async () => {
  const wallet = new WalletConnectWallet()
  await wallet.init()
  const walletKit = sdkOf(wallet)
  disconnectFromNetwork(walletKit)
  const topic = await connectDApp(walletKit)
  const handedOver: number[] = []
  wallet.onRequest((request) => handedOver.push(request.id))

  const receive = async (id: number) => {
    const request = formatJsonRpcRequest(
      'wc_sessionRequest',
      { request: { method: METHOD, params: [] }, chainId: CHAIN },
      id,
    )
    const message = await walletKit.core.crypto.encode(topic, request)
    walletKit.core.relayer.events.emit(RELAYER_EVENTS.message, { topic, message, publishedAt: Date.now() })
    await jest.advanceTimersByTimeAsync(5 * STORAGE_WRITE_MS)
  }

  const answer = async (id: number) => {
    await wallet.sendSessionResponse(topic, formatJsonRpcResult(id, faker.string.hexadecimal({ length: 64 })))
    await jest.advanceTimersByTimeAsync(5 * STORAGE_WRITE_MS)
  }

  return { handedOver, receive, answer }
}

const requestId = () => faker.number.int({ min: 1, max: 2 ** 40 })

describe('WalletConnectWallet with the WalletConnect SDK and a storage slower than its request queue', () => {
  beforeEach(() => {
    jest.spyOn(Relayer.prototype, 'transportOpen').mockResolvedValue(undefined)
    server.use(http.post('https://pulse.walletconnect.org/*', () => HttpResponse.json({})))
  })

  it('hands over an answered request only once', async () => {
    const dApp = await startWalletWithDApp()
    const id = requestId()

    await dApp.receive(id)
    await dApp.answer(id)

    expect(dApp.handedOver).toEqual([id])
  })

  it('hands over the next request after it answered one', async () => {
    const dApp = await startWalletWithDApp()
    const first = requestId()
    const next = requestId()

    await dApp.receive(first)
    await dApp.answer(first)
    await dApp.receive(next)

    expect(dApp.handedOver).toEqual([first, next])
  })
})
