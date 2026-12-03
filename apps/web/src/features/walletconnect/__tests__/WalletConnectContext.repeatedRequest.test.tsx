import type * as events from 'events'
import { faker } from '@faker-js/faker'
import { WalletKit, type WalletKitTypes } from '@reown/walletkit'
import type { SessionTypes } from '@walletconnect/types'
import { formatJsonRpcResult, type JsonRpcResponse } from '@walletconnect/jsonrpc-utils'
import { addressExBuilder, extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { render, waitFor } from '@/tests/test-utils'
import useSafeWalletProvider from '@/services/safe-wallet-provider/useSafeWalletProvider'
import { WalletConnectProvider } from '../components/WalletConnectContext'

jest.mock('@walletconnect/core', () => ({ Core: jest.fn() }))

jest.mock('@reown/walletkit', () => {
  const { EventEmitter } = jest.requireActual<typeof events>('events')

  class FakeWalletKit extends EventEmitter {
    static current: FakeWalletKit

    static async init() {
      FakeWalletKit.current = new FakeWalletKit()
      return FakeWalletKit.current
    }

    events = this
    sessions: Record<string, unknown> = {}
    getActiveSessions = () => this.sessions
    respondSessionRequest = jest.fn().mockResolvedValue(undefined)
    emitSessionEvent = jest.fn().mockResolvedValue(undefined)
    updateSession = jest.fn().mockResolvedValue(undefined)
  }

  return { WalletKit: FakeWalletKit }
})

jest.mock('@/services/safe-wallet-provider/useSafeWalletProvider')

type FakeWalletKit = {
  sessions: Record<string, SessionTypes.Struct>
  respondSessionRequest: jest.Mock
  emit: (event: 'session_request', request: WalletKitTypes.SessionRequest) => boolean
  listenerCount: (event: string) => number
}

const CHAIN_ID = '5'
const safeAddress = faker.finance.ethereumAddress()
const safeInfo = extendedSafeInfoBuilder()
  .with({ address: addressExBuilder().with({ value: safeAddress }).build(), chainId: CHAIN_ID })
  .build()

const dAppSession = (): SessionTypes.Struct =>
  ({
    topic: faker.string.hexadecimal({ length: 64 }),
    peer: { metadata: { name: faker.company.name(), description: '', url: faker.internet.url(), icons: [] } },
    namespaces: { eip155: { chains: [`eip155:${CHAIN_ID}`], accounts: [`eip155:${CHAIN_ID}:${safeAddress}`] } },
  }) as unknown as SessionTypes.Struct

const sendTransactionRequest = (session: SessionTypes.Struct): WalletKitTypes.SessionRequest => ({
  id: faker.number.int(),
  topic: session.topic,
  params: { chainId: `eip155:${CHAIN_ID}`, request: { method: 'eth_sendTransaction', params: [] } },
  verifyContext: { verified: { origin: faker.internet.url(), validation: 'VALID', verifyUrl: '' } },
})

const txHash = () => faker.string.hexadecimal({ length: 64 })

const renderConnectedTo = async (session: SessionTypes.Struct, request: jest.Mock): Promise<FakeWalletKit> => {
  jest.mocked(useSafeWalletProvider).mockReturnValue({ request } as unknown as ReturnType<typeof useSafeWalletProvider>)

  render(<WalletConnectProvider>{null}</WalletConnectProvider>, {
    initialReduxState: { safeInfo: { loading: false, loaded: true, data: safeInfo } },
  })

  const walletKit = () => (WalletKit as unknown as { current?: FakeWalletKit }).current
  await waitFor(() => expect(walletKit()?.listenerCount('session_request')).toBe(1))

  const sdk = walletKit() as FakeWalletKit
  sdk.sessions = { [session.topic]: session }
  return sdk
}

describe('WalletConnectProvider when WalletConnect emits an answered request again', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('asks the Safe wallet provider only once', async () => {
    const session = dAppSession()
    const request = sendTransactionRequest(session)
    const safeWalletRequest = jest.fn((id: number) => Promise.resolve(formatJsonRpcResult(id, txHash())))
    const sdk = await renderConnectedTo(session, safeWalletRequest)

    sdk.emit('session_request', request)
    await waitFor(() => expect(sdk.respondSessionRequest).toHaveBeenCalledTimes(1))
    sdk.emit('session_request', request)
    await waitFor(() => expect(sdk.respondSessionRequest).toHaveBeenCalledTimes(2))

    expect(safeWalletRequest).toHaveBeenCalledTimes(1)
  })

  it('sends the response it sent the first time, so that WalletConnect moves on to the next request', async () => {
    const session = dAppSession()
    const request = sendTransactionRequest(session)
    const firstResponse: JsonRpcResponse = formatJsonRpcResult(request.id, txHash())
    const safeWalletRequest = jest
      .fn()
      .mockResolvedValueOnce(firstResponse)
      .mockResolvedValueOnce(formatJsonRpcResult(request.id, txHash()))
    const sdk = await renderConnectedTo(session, safeWalletRequest)

    sdk.emit('session_request', request)
    await waitFor(() => expect(sdk.respondSessionRequest).toHaveBeenCalledTimes(1))
    sdk.emit('session_request', request)

    await waitFor(() =>
      expect(sdk.respondSessionRequest).toHaveBeenNthCalledWith(2, { topic: session.topic, response: firstResponse }),
    )
  })
})
