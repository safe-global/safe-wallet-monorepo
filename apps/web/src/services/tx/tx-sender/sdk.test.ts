import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { Interface, ZeroAddress, type JsonRpcProvider } from 'ethers'
import type Safe from '@safe-global/protocol-kit'
import {
  buildSignatureBytes,
  calculateSafeTransactionHash,
  EthSafeSignature,
  EthSafeTransaction,
  preimageSafeTransactionHash,
} from '@safe-global/protocol-kit'
import type { SafeTransaction, SafeTransactionData } from '@safe-global/types-kit'
import type { TxSenderScope } from '@safe-global/views/components/tx-flow/safe-scope/types'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { tryContractTxSigning } from './sdk'

type RpcRequest = { id: number; method: string; params: Array<{ to: string; data: string }> }
type RpcReply = { result: string } | { error: { code: number; message: string; data?: string } }
type EthCall = { to: string; data: string }

const CHAIN_ID = 11155111n
const SAFE_ACCEPTS: RpcReply = { result: '0x' }
const SAFE_REJECTS: RpcReply = {
  error: {
    code: 3,
    message: 'execution reverted: GS024',
    data: new Interface(['error Error(string)']).encodeErrorResult('Error', ['GS024']),
  },
}

const checkNSignatures = new Interface([
  'function checkNSignatures(bytes32 dataHash, bytes data, bytes signatures, uint256 requiredSignatures) view',
])

const serveRpc = (rpcUrl: string, ethCallReply: RpcReply): EthCall[] => {
  const ethCalls: EthCall[] = []
  const answer = ({ id, method, params }: RpcRequest) => {
    if (method !== 'eth_call') return { jsonrpc: '2.0', id, result: `0x${CHAIN_ID.toString(16)}` }
    ethCalls.push({ to: params[0].to.toLowerCase(), data: params[0].data })
    return { jsonrpc: '2.0', id, ...ethCallReply }
  }
  server.use(
    http.post(rpcUrl, async ({ request }) => {
      const body = (await request.json()) as RpcRequest | RpcRequest[]
      return HttpResponse.json(Array.isArray(body) ? body.map(answer) : answer(body))
    }),
  )
  return ethCalls
}

const safeTxData = (): SafeTransactionData => ({
  to: fakerChecksummedAddress(),
  value: faker.number.bigInt({ max: 10n ** 18n }).toString(),
  data: faker.string.hexadecimal({ length: 2 * faker.number.int({ max: 100 }), casing: 'lower' }),
  operation: 0,
  safeTxGas: '0',
  baseGas: '0',
  gasPrice: '0',
  gasToken: ZeroAddress,
  refundReceiver: ZeroAddress,
  nonce: faker.number.int({ max: 1000 }),
})

const walletAnswering = (answer: () => Promise<string>) => jest.fn(answer)

const safeSdk = (safeAddress: string, safeVersion: string, signTypedData: jest.Mock): Safe =>
  ({
    getContractVersion: () => safeVersion,
    getAddress: async () => safeAddress,
    getChainId: async () => CHAIN_ID,
    getSafeProvider: () => ({ signTypedData }),
    getTransactionHash: async (tx: SafeTransaction) =>
      calculateSafeTransactionHash(safeAddress, tx.data, safeVersion, CHAIN_ID),
    copyTransaction: async (tx: SafeTransaction) => new EthSafeTransaction({ ...tx.data }),
  }) as unknown as Safe

const scopeOn = (rpcUrl: string, safeAddress: string, sdk: Safe): TxSenderScope => ({
  chainId: CHAIN_ID.toString(),
  safeAddress,
  sdk,
  web3ReadOnly: { _getConnection: () => ({ url: rpcUrl }) } as unknown as JsonRpcProvider,
})

describe('tryContractTxSigning', () => {
  let rpcUrl: string
  let safeAddress: string
  let owner: string
  let safeTx: SafeTransaction
  let walletSignature: string

  beforeEach(() => {
    rpcUrl = faker.internet.url({ appendSlash: false })
    safeAddress = fakerChecksummedAddress()
    owner = fakerChecksummedAddress()
    safeTx = new EthSafeTransaction(safeTxData())
    walletSignature = faker.string.hexadecimal({ length: 2 * 1855, casing: 'lower' })
  })

  it("adds the wallet's answer as the owner's contract signature when the Safe accepts it", async () => {
    const sdk = safeSdk(
      safeAddress,
      '1.4.1',
      walletAnswering(async () => walletSignature),
    )
    serveRpc(rpcUrl, SAFE_ACCEPTS)

    const signedTx = await tryContractTxSigning(safeTx, sdk, owner, scopeOn(rpcUrl, safeAddress, sdk))

    const signature = signedTx?.getSignature(owner)
    expect(signature?.isContractSignature).toBe(true)
    expect(signature?.data).toBe(walletSignature)
  })

  it.each(['1.3.0', '1.4.1', '1.5.0'])(
    'asks a Safe %s to check the signature with the EIP-1271 call of an execution',
    async (safeVersion) => {
      const sdk = safeSdk(
        safeAddress,
        safeVersion,
        walletAnswering(async () => walletSignature),
      )
      const ethCalls = serveRpc(rpcUrl, SAFE_ACCEPTS)

      await tryContractTxSigning(safeTx, sdk, owner, scopeOn(rpcUrl, safeAddress, sdk))

      expect(ethCalls).toEqual([
        {
          to: safeAddress.toLowerCase(),
          data: checkNSignatures.encodeFunctionData('checkNSignatures', [
            calculateSafeTransactionHash(safeAddress, safeTx.data, safeVersion, CHAIN_ID),
            preimageSafeTransactionHash(safeAddress, safeTx.data, safeVersion, CHAIN_ID),
            buildSignatureBytes([new EthSafeSignature(owner, walletSignature, true)]),
            1,
          ]),
        },
      ])
    },
  )

  it('asks the wallet for the EIP-712 SafeTx of the Safe on its chain', async () => {
    const signTypedData = walletAnswering(async () => walletSignature)
    const sdk = safeSdk(safeAddress, '1.4.1', signTypedData)
    serveRpc(rpcUrl, SAFE_ACCEPTS)

    await tryContractTxSigning(safeTx, sdk, owner, scopeOn(rpcUrl, safeAddress, sdk))

    expect(signTypedData).toHaveBeenCalledWith({
      safeAddress,
      safeVersion: '1.4.1',
      chainId: CHAIN_ID,
      data: safeTx.data,
    })
  })

  it('returns undefined when the Safe rejects the signature', async () => {
    const sdk = safeSdk(
      safeAddress,
      '1.4.1',
      walletAnswering(async () => walletSignature),
    )
    serveRpc(rpcUrl, SAFE_REJECTS)

    const signedTx = await tryContractTxSigning(safeTx, sdk, owner, scopeOn(rpcUrl, safeAddress, sdk))

    expect(signedTx).toBeUndefined()
  })

  it('propagates HTTP 429 when the RPC throttles signature verification', async () => {
    const sdk = safeSdk(
      safeAddress,
      '1.4.1',
      walletAnswering(async () => walletSignature),
    )
    server.use(http.post(rpcUrl, () => new HttpResponse(null, { status: 429, headers: { 'Retry-After': '0' } })))

    const signing = tryContractTxSigning(safeTx, sdk, owner, scopeOn(rpcUrl, safeAddress, sdk))

    await expect(signing).rejects.toMatchObject({ cause: { status: 429 } })
  })

  it('propagates a JSON-RPC rate limit when checking the signature', async () => {
    const sdk = safeSdk(
      safeAddress,
      '1.4.1',
      walletAnswering(async () => walletSignature),
    )
    serveRpc(rpcUrl, { error: { code: -32005, message: 'Limit exceeded' } })

    const signing = tryContractTxSigning(safeTx, sdk, owner, scopeOn(rpcUrl, safeAddress, sdk))

    await expect(signing).rejects.toMatchObject({ cause: { code: -32005 } })
  })

  it('returns undefined without asking the Safe when the wallet cannot sign typed data', async () => {
    const unsupported = { code: 4200, message: 'The requested method is not supported by this wallet' }
    const sdk = safeSdk(
      safeAddress,
      '1.4.1',
      walletAnswering(() => Promise.reject(unsupported)),
    )
    const ethCalls = serveRpc(rpcUrl, SAFE_ACCEPTS)

    const signedTx = await tryContractTxSigning(safeTx, sdk, owner, scopeOn(rpcUrl, safeAddress, sdk))

    expect(signedTx).toBeUndefined()
    expect(ethCalls).toHaveLength(0)
  })

  it('throws when the user rejects the signature in the wallet', async () => {
    const rejected = { code: 4001, message: 'User rejected the request.' }
    const sdk = safeSdk(
      safeAddress,
      '1.4.1',
      walletAnswering(() => Promise.reject(rejected)),
    )
    serveRpc(rpcUrl, SAFE_ACCEPTS)

    const signing = tryContractTxSigning(safeTx, sdk, owner, scopeOn(rpcUrl, safeAddress, sdk))

    await expect(signing).rejects.toBe(rejected)
  })

  it('returns undefined without asking the wallet when the Safe is older than 1.3.0', async () => {
    const signTypedData = walletAnswering(async () => walletSignature)
    const sdk = safeSdk(safeAddress, '1.2.0', signTypedData)

    const signedTx = await tryContractTxSigning(safeTx, sdk, owner, scopeOn(rpcUrl, safeAddress, sdk))

    expect(signedTx).toBeUndefined()
    expect(signTypedData).not.toHaveBeenCalled()
  })
})
