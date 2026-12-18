import { waitFor } from '@testing-library/react'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { SpaceRelayDto } from '@safe-global/store/gateway/AUTO_GENERATED/relay'
import type { SafeTransaction } from '@safe-global/types-kit'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import type Safe from '@safe-global/protocol-kit'
import type { MultiSendCallOnlyContractImplementationType } from '@safe-global/protocol-kit'
import extractTxInfo from '../../extractTxInfo'
import * as txEvents from '../../txEvents'
import { createTx, createExistingTx, createRejectTx } from '@/services/tx/tx-sender/create'
import {
  dispatchContractTxSigning,
  dispatchNestedTxCreation,
  dispatchOnChainSigning,
  dispatchTxConfirmation,
  dispatchTxExecution,
  dispatchTxProposal,
  dispatchTxSigning,
  dispatchProposerTxSigning,
  dispatchBatchExecutionRelay,
  dispatchTxRelay,
} from '@/services/tx/tx-sender/dispatch'
import * as sdk from '../sdk'
import { BrowserProvider, concat, type TransactionReceipt, zeroPadValue, type JsonRpcSigner } from 'ethers'
import { encodeNestedTxPayload } from '../../nestedTxEnvelope'
import { getChildDeclared } from '../../nestedSignerDeclared'
import { getChildWorkspaceNote } from '../../nestedSignerWorkspaceNote'
import { workspaceNoteProposalBuilder } from '@/tests/builders/workspaceNote'
import type { WorkspaceNoteProposal } from '@/features/tx-notes/public/types'
import * as safeContracts from '@/services/contracts/safeContracts'

import * as web3 from '@/hooks/wallets/web3'
import { http, HttpResponse } from 'msw'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { toBeHex } from 'ethers'
import { faker } from '@faker-js/faker'
import { EthSafeSignature, generatePreValidatedSignature } from '@safe-global/protocol-kit'
import type { ConnectedWallet } from '@/hooks/wallets/useOnboard'
import { createMockSafeTransaction } from '@/tests/transactions'
import { MockEip1193Provider } from '@/tests/mocks/providers'
import { SimpleTxWatcher } from '@safe-global/utils/services/SimpleTxWatcher'
import { requestSafenetCheck } from '@/features/safenet-checks/public/services/requestSafenetCheck'
import { declaredAttributionBuilder } from '@/tests/builders/declaredAttribution'
import type { DeclaredAttribution } from '@safe-global/utils/utils/declaredAttribution'

const SIGNER_ADDRESS = '0x1234567890123456789012345678901234567890'
const TX_HASH = '0x1234567890'

// Mock extractTxInfo
jest.mock('../../extractTxInfo', () => ({
  __esModule: true,
  default: jest.fn(() => ({
    txParams: {},
    signatures: [],
  })),
}))
jest.mock('@/features/safenet-checks/public/services/requestSafenetCheck', () => ({
  requestSafenetCheck: jest.fn(),
}))

// Mock Safe SDK
const mockSafeSDK = {
  createTransaction: jest.fn(() => ({
    signatures: new Map(),
    addSignature: jest.fn(),
    data: {
      nonce: 1,
    },
  })),
  createRejectionTransaction: jest.fn(() => ({
    addSignature: jest.fn(),
  })),
  signTransaction: jest.fn(),
  signTypedData: jest.fn(),
  signHash: jest.fn(),
  executeTransaction: jest.fn(() =>
    Promise.resolve({
      hash: TX_HASH,
      transactionResponse: {
        wait: jest.fn(() => Promise.resolve({})),
      },
    }),
  ),
  connect: jest.fn(() => Promise.resolve(mockSafeSDK)),
  getChainId: jest.fn(() => Promise.resolve(4)),
  getAddress: jest.fn(() => '0x0000000000000000000000000000000000000123'),
  getTransactionHash: jest.fn(() => Promise.resolve('0x1234567890')),
  getContractVersion: jest.fn(() => Promise.resolve('1.1.1')),
  getEthAdapter: jest.fn(() => ({
    getSignerAddress: jest.fn(() => Promise.resolve(SIGNER_ADDRESS)),
  })),
} as unknown as Safe

describe('txSender', () => {
  beforeAll(() => {
    const mockBrowserProvider = new BrowserProvider(MockEip1193Provider)

    jest.spyOn(mockBrowserProvider, 'getSigner').mockImplementation(
      async () =>
        Promise.resolve({
          getAddress: jest.fn(() => Promise.resolve('0x0000000000000000000000000000000000000123')),
          provider: MockEip1193Provider,
        }) as unknown as JsonRpcSigner,
    )

    jest.spyOn(web3, 'createWeb3').mockImplementation(() => mockBrowserProvider)

    setSafeSDK(mockSafeSDK)

    jest.spyOn(txEvents, 'txDispatch')

    // Initialize store for tests that need it (e.g., dispatchBatchExecutionRelay)
    const { makeStore, setStoreInstance } = require('@/store')
    const testStore = makeStore({})
    setStoreInstance(testStore)
  })

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('createTx', () => {
    it('should create a tx', async () => {
      const txParams = {
        to: '0x123',
        value: '1',
        data: '0x0',
        safeTxGas: '60000',
      }
      await createTx(txParams)

      const safeTransactionData = {
        to: '0x123',
        value: '1',
        data: '0x0',
        safeTxGas: '60000',
      }
      expect(mockSafeSDK.createTransaction).toHaveBeenCalledWith({ transactions: [{ ...safeTransactionData }] })
    })

    it('should create a tx with a given nonce', async () => {
      const txParams = {
        to: '0x123',
        value: '1',
        data: '0x0',
        nonce: 100,
      }
      await createTx(txParams, 18)

      const safeTransactionData = {
        to: '0x123',
        value: '1',
        data: '0x0',
        nonce: 18,
      }
      expect(mockSafeSDK.createTransaction).toHaveBeenCalledWith({ transactions: [{ ...safeTransactionData }] })
    })
  })

  describe('createExistingTx', () => {
    it('should create a tx from an existing proposal', async () => {
      const tx = await createExistingTx('4', '0x345')

      expect(extractTxInfo).toHaveBeenCalled()
      expect(mockSafeSDK.createTransaction).toHaveBeenCalled()

      expect(tx).toBeDefined()
      expect(tx.addSignature).toBeDefined()
    })

    it('should add a contract signature confirmation as a contract signature with only its data', async () => {
      const owner = faker.finance.ethereumAddress()
      const data = faker.string.hexadecimal({ length: 64, casing: 'lower', prefix: '' })
      const word = (value: number) => value.toString(16).padStart(64, '0')
      const signature = `0x${owner.slice(2).padStart(64, '0')}${word(65)}00${word(32)}${data}`
      ;(extractTxInfo as jest.Mock).mockReturnValueOnce({ txParams: {}, signatures: { [owner]: signature } })

      const tx = await createExistingTx('4', '0x345')

      expect(tx.addSignature).toHaveBeenCalledWith(
        expect.objectContaining({ signer: owner, data: `0x${data}`, isContractSignature: true }),
      )
    })
  })

  describe('createRejectTx', () => {
    it('should create a tx to reject a proposal', async () => {
      const tx = await createRejectTx(1)

      expect(mockSafeSDK.createRejectionTransaction).toHaveBeenCalledWith(1)
      expect(tx).toBeDefined()
      expect(tx.addSignature).toBeDefined()
    })
  })

  describe('dispatchTxProposal', () => {
    it('should NOT dispatch a tx proposal if tx is unsigned', async () => {
      server.use(
        http.post(`${GATEWAY_URL}/v1/chains/4/transactions/0x123/propose`, () => {
          return HttpResponse.json({
            txId: '123',
            txInfo: {
              type: 'Custom',
              to: { value: '0x123' },
              dataSize: '100',
              isCancellation: false,
            },
            timestamp: Date.now(),
            txStatus: 'AWAITING_CONFIRMATIONS',
          })
        }),
      )

      const tx = await createTx({
        to: '0x123',
        value: '1',
        data: '0x0',
      })

      const proposedTx = await dispatchTxProposal({
        chainId: '4',
        safeAddress: '0x123',
        sender: '0x456',
        safeTx: tx,
        declared: undefined,
      })

      expect(proposedTx).toEqual({
        txId: '123',
        txInfo: expect.any(Object),
        timestamp: expect.any(Number),
        txStatus: 'AWAITING_CONFIRMATIONS',
      })

      expect(txEvents.txDispatch).not.toHaveBeenCalled()
    })

    it('should dispatch a PROPOSED event if tx is signed and has no id', async () => {
      server.use(
        http.post(`${GATEWAY_URL}/v1/chains/4/transactions/0x123/propose`, () => {
          return HttpResponse.json({
            txId: '123',
            txInfo: {
              type: 'Custom',
              to: { value: '0x123' },
              dataSize: '100',
              isCancellation: false,
            },
            timestamp: Date.now(),
            txStatus: 'AWAITING_CONFIRMATIONS',
          })
        }),
      )

      const tx = createMockSafeTransaction({
        to: '0x123',
        data: '0x0',
      })
      tx.addSignature(generatePreValidatedSignature('0x1234567890123456789012345678901234567890'))

      const proposedTx = await dispatchTxProposal({
        chainId: '4',
        safeAddress: '0x123',
        sender: '0x456',
        safeTx: tx,
        declared: undefined,
      })

      expect(proposedTx.txId).toBe('123')

      expect(txEvents.txDispatch).toHaveBeenCalledWith('PROPOSED', {
        txId: '123',
        nonce: 0,
        chainId: '4',
        safeAddress: '0x123',
      })
      expect(requestSafenetCheck).toHaveBeenCalledWith(expect.objectContaining({ isFirstSignature: true }))
    })

    it('should send the declared attribution with the proposal', async () => {
      let body: Record<string, unknown> | undefined
      server.use(
        http.post(`${GATEWAY_URL}/v1/chains/4/transactions/0x123/propose`, async ({ request }) => {
          body = (await request.json()) as Record<string, unknown>
          return HttpResponse.json({ txId: '123', txStatus: 'AWAITING_CONFIRMATIONS' })
        }),
      )
      const declared = declaredAttributionBuilder().build()

      await dispatchTxProposal({
        chainId: '4',
        safeAddress: '0x123',
        sender: '0x456',
        safeTx: createMockSafeTransaction({ to: '0x123', data: '0x0' }),
        declared,
      })

      expect(body?.declared).toEqual(declared)
    })

    it('should propose through the Workspace with the Workspace note', async () => {
      const spaceId = faker.string.uuid()
      const text = faker.lorem.sentence()
      let body: Record<string, unknown> | undefined
      server.use(
        http.post(`${GATEWAY_URL}/v1/spaces/${spaceId}/transactions/4/0x123/propose`, async ({ request }) => {
          body = (await request.json()) as Record<string, unknown>
          return HttpResponse.json({ txId: '123', txStatus: 'AWAITING_CONFIRMATIONS', workspaceNote: null })
        }),
      )

      await dispatchTxProposal({
        chainId: '4',
        safeAddress: '0x123',
        sender: '0x456',
        safeTx: createMockSafeTransaction({ to: '0x123', data: '0x0' }),
        declared: undefined,
        workspaceNote: { spaceId, text },
      })

      expect(body?.workspaceNote).toBe(text)
    })

    it('should fail to propose a new tx', async () => {
      server.use(
        http.post(`${GATEWAY_URL}/v1/chains/4/transactions/0x123/propose`, () => {
          return HttpResponse.json({ message: 'Invalid transaction' }, { status: 400 })
        }),
      )

      const tx = await createTx({
        to: '0x123',
        value: '1',
        data: '0x0',
      })

      await expect(
        dispatchTxProposal({ chainId: '4', safeAddress: '0x123', sender: '0x456', safeTx: tx, declared: undefined }),
      ).rejects.toThrow()

      expect(txEvents.txDispatch).toHaveBeenCalledWith('PROPOSE_FAILED', {
        error: expect.any(Error),
      })
    })
  })

  describe('dispatchTxConfirmation', () => {
    const SAFE_ADDRESS = '0x123'
    const OTHER_SIGNER = '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd'
    const TX_ID = `multisig_${SAFE_ADDRESS}_${TX_HASH}`
    const CONFIRMATIONS_URL = `${GATEWAY_URL}/v1/chains/4/transactions/${TX_HASH}/confirmations`
    const PROPOSE_URL = `${GATEWAY_URL}/v1/chains/4/transactions/${SAFE_ADDRESS}/propose`

    const confirmationResponse = {
      txId: TX_ID,
      safeAddress: SAFE_ADDRESS,
      txHash: null,
      txStatus: 'AWAITING_CONFIRMATIONS',
      txInfo: { type: 'Custom', to: { value: '0x123' }, dataSize: '100', isCancellation: false },
      detailedExecutionInfo: { type: 'MULTISIG', nonce: 0, confirmationsRequired: 3, confirmations: [] },
    }

    const createSignedTx = (...signers: string[]) => {
      const tx = createMockSafeTransaction({ to: '0x123', data: '0x0' })
      signers.forEach((signer) => tx.addSignature(generatePreValidatedSignature(signer)))
      return tx
    }

    it('should send the signature to the confirmations endpoint and dispatch SIGNATURE_PROPOSED', async () => {
      const proposeHandler = jest.fn()
      let capturedBody: unknown

      server.use(
        http.post(CONFIRMATIONS_URL, async ({ request }) => {
          capturedBody = await request.json()
          return HttpResponse.json(confirmationResponse)
        }),
        http.post(PROPOSE_URL, () => {
          proposeHandler()
          return HttpResponse.json({ txId: TX_ID })
        }),
      )

      const tx = createSignedTx(OTHER_SIGNER, SIGNER_ADDRESS)

      const confirmedTx = await dispatchTxConfirmation({
        chainId: '4',
        safeAddress: SAFE_ADDRESS,
        sender: SIGNER_ADDRESS,
        safeTx: tx,
        txId: TX_ID,
      })

      expect(confirmedTx).toEqual(confirmationResponse)
      expect(capturedBody).toEqual({ signature: generatePreValidatedSignature(SIGNER_ADDRESS).data })
      expect(proposeHandler).not.toHaveBeenCalled()
      expect(txEvents.txDispatch).toHaveBeenCalledWith('SIGNATURE_PROPOSED', {
        txId: TX_ID,
        signerAddress: SIGNER_ADDRESS,
        nonce: 0,
        chainId: '4',
        safeAddress: SAFE_ADDRESS,
      })
      expect(requestSafenetCheck).toHaveBeenCalledWith(expect.objectContaining({ isFirstSignature: false }))
    })

    it('should look up the signature by sender regardless of address casing', async () => {
      let capturedBody: unknown
      server.use(
        http.post(CONFIRMATIONS_URL, async ({ request }) => {
          capturedBody = await request.json()
          return HttpResponse.json(confirmationResponse)
        }),
      )

      await dispatchTxConfirmation({
        chainId: '4',
        safeAddress: SAFE_ADDRESS,
        sender: OTHER_SIGNER.toUpperCase().replace('0X', '0x'),
        safeTx: createSignedTx(OTHER_SIGNER),
        txId: TX_ID,
      })

      expect(capturedBody).toEqual({ signature: generatePreValidatedSignature(OTHER_SIGNER).data })
    })

    it('should add each subsequent signature as a confirmation without re-proposing', async () => {
      const proposeHandler = jest.fn()
      const capturedBodies: unknown[] = []

      server.use(
        http.post(CONFIRMATIONS_URL, async ({ request }) => {
          capturedBodies.push(await request.json())
          return HttpResponse.json(confirmationResponse)
        }),
        http.post(PROPOSE_URL, () => {
          proposeHandler()
          return HttpResponse.json({ txId: TX_ID })
        }),
      )

      const tx = createSignedTx(SIGNER_ADDRESS)

      tx.addSignature(generatePreValidatedSignature(OTHER_SIGNER))
      await dispatchTxConfirmation({
        chainId: '4',
        safeAddress: SAFE_ADDRESS,
        sender: OTHER_SIGNER,
        safeTx: tx,
        txId: TX_ID,
      })

      const THIRD_SIGNER = '0x9999999999999999999999999999999999999999'
      tx.addSignature(generatePreValidatedSignature(THIRD_SIGNER))
      await dispatchTxConfirmation({
        chainId: '4',
        safeAddress: SAFE_ADDRESS,
        sender: THIRD_SIGNER,
        safeTx: tx,
        txId: TX_ID,
      })

      expect(proposeHandler).not.toHaveBeenCalled()
      expect(capturedBodies).toEqual([
        { signature: generatePreValidatedSignature(OTHER_SIGNER).data },
        { signature: generatePreValidatedSignature(THIRD_SIGNER).data },
      ])
      expect(txEvents.txDispatch).toHaveBeenCalledTimes(2)
      expect(txEvents.txDispatch).toHaveBeenNthCalledWith(
        1,
        'SIGNATURE_PROPOSED',
        expect.objectContaining({ signerAddress: OTHER_SIGNER }),
      )
      expect(txEvents.txDispatch).toHaveBeenNthCalledWith(
        2,
        'SIGNATURE_PROPOSED',
        expect.objectContaining({ signerAddress: THIRD_SIGNER }),
      )
    })

    it('should dispatch SIGNATURE_PROPOSE_FAILED when the gateway rejects the confirmation', async () => {
      server.use(
        http.post(CONFIRMATIONS_URL, () => HttpResponse.json({ message: 'Invalid signature' }, { status: 422 })),
      )

      await expect(
        dispatchTxConfirmation({
          chainId: '4',
          safeAddress: SAFE_ADDRESS,
          sender: SIGNER_ADDRESS,
          safeTx: createSignedTx(SIGNER_ADDRESS),
          txId: TX_ID,
        }),
      ).rejects.toThrow('Invalid signature')

      expect(txEvents.txDispatch).toHaveBeenCalledWith('SIGNATURE_PROPOSE_FAILED', {
        txId: TX_ID,
        error: expect.any(Error),
        chainId: '4',
        safeAddress: SAFE_ADDRESS,
      })
      expect(txEvents.txDispatch).not.toHaveBeenCalledWith('SIGNATURE_PROPOSED', expect.anything())
    })

    it('should fail without calling the gateway when the sender has not signed', async () => {
      const confirmationsHandler = jest.fn()
      server.use(
        http.post(CONFIRMATIONS_URL, () => {
          confirmationsHandler()
          return HttpResponse.json(confirmationResponse)
        }),
      )

      await expect(
        dispatchTxConfirmation({
          chainId: '4',
          safeAddress: SAFE_ADDRESS,
          sender: SIGNER_ADDRESS,
          safeTx: createSignedTx(OTHER_SIGNER),
          txId: TX_ID,
        }),
      ).rejects.toThrow(`No signature from ${SIGNER_ADDRESS} found on transaction ${TX_ID}`)

      expect(confirmationsHandler).not.toHaveBeenCalled()
      expect(txEvents.txDispatch).toHaveBeenCalledWith(
        'SIGNATURE_PROPOSE_FAILED',
        expect.objectContaining({ txId: TX_ID }),
      )
    })
  })

  describe('dispatchTxSigning', () => {
    it('should sign a tx', async () => {
      const tx = await createTx({
        to: '0x123',
        value: '1',
        data: '0x0',
        nonce: 1,
      })

      const signedTx = await dispatchTxSigning(tx, MockEip1193Provider, '0x345')

      expect(mockSafeSDK.createTransaction).toHaveBeenCalled()

      expect(mockSafeSDK.signTransaction).toHaveBeenCalledWith(expect.anything(), 'eth_signTypedData')

      expect(signedTx).not.toBe(tx)

      expect(txEvents.txDispatch).not.toHaveBeenCalledWith('SIGN_FAILED', { txId: '0x345', error: new Error('error') })
      expect(txEvents.txDispatch).toHaveBeenCalledWith('SIGNED', { txId: '0x345' })
    })

    it('should only sign with `eth_signTypedData` on older Safes', async () => {
      const tx = await createTx({
        to: '0x123',
        value: '1',
        data: '0x0',
        nonce: 1,
      })

      const signedTx = await dispatchTxSigning(tx, MockEip1193Provider, '0x345')

      expect(mockSafeSDK.createTransaction).toHaveBeenCalledTimes(1)

      expect(mockSafeSDK.signTransaction).toHaveBeenCalledWith(expect.anything(), 'eth_signTypedData')

      expect(signedTx).not.toBe(tx)

      expect(txEvents.txDispatch).not.toHaveBeenCalledWith('SIGN_FAILED', { txId: '0x345', error: new Error('error') })
      expect(txEvents.txDispatch).toHaveBeenCalledWith('SIGNED', { txId: '0x345' })
    })

    it("should only sign with `eth_signTypedData` for unsupported contracts (backend returns `SafeInfo['version']` as `null`)", async () => {
      const tx = await createTx({
        to: '0x123',
        value: '1',
        data: '0x0',
        nonce: 1,
      })

      const signedTx = await dispatchTxSigning(tx, MockEip1193Provider, '0x345')

      expect(mockSafeSDK.createTransaction).toHaveBeenCalledTimes(1)

      expect(mockSafeSDK.signTransaction).toHaveBeenCalledWith(expect.anything(), 'eth_signTypedData')

      expect(signedTx).not.toBe(tx)

      expect(txEvents.txDispatch).not.toHaveBeenCalledWith('SIGN_FAILED', { txId: '0x345', error: new Error('error') })
      expect(txEvents.txDispatch).toHaveBeenCalledWith('SIGNED', { txId: '0x345' })
    })

    it('should throw the non-rejection error if it is the final signing method', async () => {
      ;(mockSafeSDK.signTransaction as jest.Mock).mockImplementationOnce(() =>
        Promise.reject(new Error('failure-specific error')),
      ) // `eth_signTypedData` fails

      const tx = await createTx({
        to: '0x123',
        value: '1',
        data: '0x0',
        nonce: 1,
      })

      let signedTx

      try {
        signedTx = await dispatchTxSigning(tx, MockEip1193Provider, '0x345')
      } catch (error) {
        expect(mockSafeSDK.createTransaction).toHaveBeenCalledTimes(1)

        expect(mockSafeSDK.signTransaction).toHaveBeenCalledWith(expect.anything(), 'eth_signTypedData')

        expect(signedTx).not.toBe(tx)

        expect((error as Error).message).toBe('failure-specific error')

        expect(txEvents.txDispatch).toHaveBeenCalledWith('SIGN_FAILED', {
          txId: '0x345',
          error,
        })
        expect(txEvents.txDispatch).not.toHaveBeenCalledWith('SIGNED', { txId: '0x345' })
      }
    })
  })

  describe('dispatchContractTxSigning', () => {
    const SMART_ACCOUNT = zeroPadValue('0x0456', 20)

    it('returns the signed tx and dispatches SIGNED when the smart contract wallet signs off-chain', async () => {
      const tx = await createTx({ to: '0x123', value: '1', data: '0x0', nonce: 1 })
      const signedTx = await createTx({ to: '0x123', value: '1', data: '0x0', nonce: 1 })
      jest.spyOn(sdk, 'tryContractTxSigning').mockResolvedValue(signedTx)

      const result = await dispatchContractTxSigning(tx, MockEip1193Provider, SMART_ACCOUNT, '0x345')

      expect(result).toBe(signedTx)
      expect(txEvents.txDispatch).toHaveBeenCalledWith('SIGNED', { txId: '0x345' })
    })

    it('returns undefined without an event when the smart contract wallet cannot sign off-chain', async () => {
      const tx = await createTx({ to: '0x123', value: '1', data: '0x0', nonce: 1 })
      jest.spyOn(sdk, 'tryContractTxSigning').mockResolvedValue(undefined)

      const result = await dispatchContractTxSigning(tx, MockEip1193Provider, SMART_ACCOUNT, '0x345')

      expect(result).toBeUndefined()
      expect(txEvents.txDispatch).not.toHaveBeenCalled()
    })

    it('dispatches SIGN_FAILED and throws when the user rejects the signature', async () => {
      const tx = await createTx({ to: '0x123', value: '1', data: '0x0', nonce: 1 })
      const rejection = new Error('User rejected the request.')
      jest.spyOn(sdk, 'tryContractTxSigning').mockRejectedValue(rejection)

      const signing = dispatchContractTxSigning(tx, MockEip1193Provider, SMART_ACCOUNT, '0x345')

      await expect(signing).rejects.toBe(rejection)
      expect(txEvents.txDispatch).toHaveBeenCalledWith('SIGN_FAILED', { txId: '0x345', error: rejection })
    })
  })

  describe('dispatchProposerTxSigning', () => {
    const proposerAddress = toBeHex(faker.number.bigInt({ min: 1n }), 20)
    const proposerSignature = new EthSafeSignature(proposerAddress, `0x${'a'.repeat(64)}${'b'.repeat(64)}1f`)

    const proposerWallet = (label: string): ConnectedWallet => ({
      address: proposerAddress,
      chainId: '1',
      label,
      provider: MockEip1193Provider,
    })

    it('signs the typed data of the transaction for a typed-data wallet and adds the signature', async () => {
      ;(mockSafeSDK.signTypedData as jest.Mock).mockResolvedValueOnce(proposerSignature)
      const safeTx = createMockSafeTransaction({ to: '0x123', data: '0x0' })

      const signedTx = await dispatchProposerTxSigning(safeTx, proposerWallet('MetaMask'))

      expect(mockSafeSDK.signTypedData).toHaveBeenCalledWith(safeTx)
      expect(mockSafeSDK.signHash).not.toHaveBeenCalled()
      expect(signedTx.getSignature(proposerAddress)).toBe(proposerSignature)
    })

    it('signs the transaction hash for an eth_sign wallet and adds the signature', async () => {
      ;(mockSafeSDK.signHash as jest.Mock).mockResolvedValueOnce(proposerSignature)
      const safeTx = createMockSafeTransaction({ to: '0x123', data: '0x0' })

      const signedTx = await dispatchProposerTxSigning(safeTx, proposerWallet('Trezor'))

      expect(mockSafeSDK.signHash).toHaveBeenCalledWith(TX_HASH)
      expect(mockSafeSDK.signTypedData).not.toHaveBeenCalled()
      expect(signedTx.getSignature(proposerAddress)).toBe(proposerSignature)
    })

    it('propagates a rejected signature without adding one', async () => {
      ;(mockSafeSDK.signTypedData as jest.Mock).mockRejectedValueOnce(new Error('User rejected'))
      const safeTx = createMockSafeTransaction({ to: '0x123', data: '0x0' })

      await expect(dispatchProposerTxSigning(safeTx, proposerWallet('MetaMask'))).rejects.toThrow('User rejected')
      expect(safeTx.signatures.size).toBe(0)
    })
  })

  describe('dispatchTxExecution', () => {
    it('should execute a tx', async () => {
      const simpleTxWatcherInstance = SimpleTxWatcher.getInstance()
      const watchTxHashSpy = jest.spyOn(simpleTxWatcherInstance, 'watchTxHash')
      watchTxHashSpy.mockImplementation(() => Promise.resolve({ status: 1 } as TransactionReceipt))

      const txId = 'tx_id_123'
      const safeAddress = toBeHex('0x123', 20)

      const safeTx = await createTx({
        to: '0x123',
        value: '1',
        data: '0x0',
        nonce: 1,
      })

      await dispatchTxExecution(
        '1',
        safeTx,
        { nonce: 1 },
        txId,
        MockEip1193Provider,
        SIGNER_ADDRESS,
        safeAddress,
        false,
        true,
      )

      expect(mockSafeSDK.executeTransaction).toHaveBeenCalled()
      expect(txEvents.txDispatch).toHaveBeenCalledWith('EXECUTING', {
        txId,
        nonce: 1,
        chainId: '1',
        safeAddress,
      })
      expect(txEvents.txDispatch).toHaveBeenCalledWith('PROCESSING', {
        nonce: 1,
        txId,
        signerAddress: SIGNER_ADDRESS,
        signerNonce: 1,
        txHash: TX_HASH,
        gasLimit: undefined,
        txType: 'SafeTx',
        chainId: '1',
        safeAddress,
      })
    })

    it('should fail executing a tx', async () => {
      jest.spyOn(mockSafeSDK, 'executeTransaction').mockImplementationOnce(() => Promise.reject(new Error('error')))

      const txId = 'tx_id_123'
      const safeAddress = toBeHex('0x123', 20)

      const safeTx = await createTx({
        to: '0x123',
        value: '1',
        data: '0x0',
        nonce: 1,
      })

      await expect(
        dispatchTxExecution('1', safeTx, {}, txId, MockEip1193Provider, '5', safeAddress, false, true),
      ).rejects.toThrow('error')

      expect(mockSafeSDK.executeTransaction).toHaveBeenCalled()
      expect(txEvents.txDispatch).toHaveBeenCalledWith('FAILED', {
        txId,
        error: new Error('error'),
        nonce: 1,
        chainId: '1',
        safeAddress,
      })
    })

    it('should revert a tx', async () => {
      const simpleTxWatcherInstance = SimpleTxWatcher.getInstance()
      const watchTxHashSpy = jest.spyOn(simpleTxWatcherInstance, 'watchTxHash')
      watchTxHashSpy.mockImplementation(() => Promise.resolve({ status: 0 } as TransactionReceipt))
      const txId = 'tx_id_123'

      const safeTx = await createTx({
        to: '0x123',
        value: '1',
        data: '0x0',
        nonce: 1,
      })

      await dispatchTxExecution(
        '1',
        safeTx,
        { nonce: 1 },
        txId,
        MockEip1193Provider,
        SIGNER_ADDRESS,
        '0x123',
        false,
        true,
      )

      expect(mockSafeSDK.executeTransaction).toHaveBeenCalled()
      expect(txEvents.txDispatch).toHaveBeenCalledWith('EXECUTING', {
        txId,
        nonce: 1,
        chainId: '1',
        safeAddress: '0x123',
      })
      expect(txEvents.txDispatch).toHaveBeenCalledWith('PROCESSING', {
        nonce: 1,
        txId,
        signerAddress: SIGNER_ADDRESS,
        signerNonce: 1,
        txHash: TX_HASH,
        txType: 'SafeTx',
        gasLimit: undefined,
        chainId: '1',
        safeAddress: '0x123',
      })
    })
  })

  describe('dispatchTxRelay', () => {
    it('passes the computed safeTxHash to the relay endpoint', async () => {
      const safeAddress = toBeHex('0x789', 20)
      const safeTx = createMockSafeTransaction({
        to: safeAddress,
        data: '0x',
        value: '0',
        operation: 0,
      })
      const safe = {
        address: { value: safeAddress },
        chainId: '5',
        version: '1.3.0',
      } as unknown as Parameters<typeof dispatchTxRelay>[1]
      const chain = {} as unknown as Parameters<typeof dispatchTxRelay>[3]

      jest.spyOn(safeContracts, 'getReadOnlyCurrentGnosisSafeContract').mockResolvedValue({
        encode: jest.fn(() => '0xabcd'),
      } as any)

      let receivedBody: any
      server.use(
        http.post(`${GATEWAY_URL}/v1/chains/5/relay`, async ({ request }) => {
          receivedBody = await request.json()
          return HttpResponse.json({ taskId: '0xtask' })
        }),
      )

      await dispatchTxRelay(safeTx, safe, 'multisig_0x1', chain)

      expect(receivedBody.safeTxHash).toBe('0x1234567890')
    })

    it("relays at the Workspace's expense when a sponsoring space is given, without the chain-only gas limit", async () => {
      const safeAddress = toBeHex('0x789', 20)
      const safeTx = createMockSafeTransaction({ to: safeAddress, data: '0x', value: '0', operation: 0 })
      const safe = {
        address: { value: safeAddress },
        chainId: '5',
        version: '1.3.0',
      } as unknown as Parameters<typeof dispatchTxRelay>[1]
      const chain = {} as unknown as Parameters<typeof dispatchTxRelay>[3]

      jest.spyOn(safeContracts, 'getReadOnlyCurrentGnosisSafeContract').mockResolvedValue({
        encode: jest.fn(() => '0xabcd'),
      } as unknown as Awaited<ReturnType<typeof safeContracts.getReadOnlyCurrentGnosisSafeContract>>)

      let receivedBody: SpaceRelayDto | undefined
      const chainRelay = jest.fn()
      const entitlementsRead = jest.fn()
      server.use(
        http.post(`${GATEWAY_URL}/v1/chains/5/relay`, () => {
          chainRelay()
          return HttpResponse.json({ taskId: '0xchain' })
        }),
        http.post(`${GATEWAY_URL}/v1/spaces/space-1/chains/5/relay`, async ({ request }) => {
          receivedBody = (await request.json()) as SpaceRelayDto
          return HttpResponse.json({ taskId: '0xspace' })
        }),
        http.get(`${GATEWAY_URL}/v1/spaces/space-1/entitlements`, () => {
          entitlementsRead()
          return HttpResponse.json({ plan: null, entitlements: [] })
        }),
      )

      await dispatchTxRelay(safeTx, safe, 'multisig_0x1', chain, 100000, true, undefined, 'space-1')

      expect(chainRelay).not.toHaveBeenCalled()
      await waitFor(() => expect(entitlementsRead).toHaveBeenCalledTimes(1))
      expect(receivedBody).toEqual({
        to: safeAddress,
        data: '0xabcd',
        version: '1.3.0',
        safeTxHash: '0x1234567890',
        acceptUnverifiedSimulation: true,
      })
      expect(txEvents.txDispatch).toHaveBeenCalledWith('RELAYING', expect.objectContaining({ taskId: '0xspace' }))
    })

    it('types a spent sponsored allowance (402) and re-reads the Workspace entitlements', async () => {
      const safeAddress = toBeHex('0x789', 20)
      const safeTx = createMockSafeTransaction({ to: safeAddress, data: '0x', value: '0', operation: 0 })
      const safe = {
        address: { value: safeAddress },
        chainId: '5',
        version: '1.3.0',
      } as unknown as Parameters<typeof dispatchTxRelay>[1]
      const chain = {} as unknown as Parameters<typeof dispatchTxRelay>[3]
      jest.spyOn(safeContracts, 'getReadOnlyCurrentGnosisSafeContract').mockResolvedValue({
        encode: jest.fn(() => '0xabcd'),
      } as unknown as Awaited<ReturnType<typeof safeContracts.getReadOnlyCurrentGnosisSafeContract>>)
      const entitlementsRead = jest.fn()
      server.use(
        http.post(`${GATEWAY_URL}/v1/spaces/space-1/chains/5/relay`, () =>
          HttpResponse.json(
            {
              code: 'QUOTA_EXCEEDED',
              message: 'Quota exceeded for sponsored_transactions: 50 of 50 used.',
              feature: 'sponsored_transactions',
              quota: 50,
              used: 50,
              resetsAt: '2026-11-01T00:00:00.000Z',
            },
            { status: 402 },
          ),
        ),
        http.get(`${GATEWAY_URL}/v1/spaces/space-1/entitlements`, () => {
          entitlementsRead()
          return HttpResponse.json({ plan: null, entitlements: [] })
        }),
      )

      await expect(
        dispatchTxRelay(safeTx, safe, 'multisig_0x1', chain, undefined, undefined, undefined, 'space-1'),
      ).rejects.toMatchObject({
        name: 'QuotaExceededError',
        feature: 'sponsored_transactions',
        quota: 50,
        resetsAt: '2026-11-01T00:00:00.000Z',
      })
      expect(txEvents.txDispatch).toHaveBeenCalledWith(
        'FAILED',
        expect.objectContaining({ error: expect.objectContaining({ name: 'QuotaExceededError' }) }),
      )
      await waitFor(() => expect(entitlementsRead).toHaveBeenCalledTimes(1))
    })
  })

  describe('dispatchTxRelay refusals', () => {
    const safeAddress = toBeHex('0x789', 20)
    const safe = {
      address: { value: safeAddress },
      chainId: '5',
      version: '1.3.0',
    } as unknown as Parameters<typeof dispatchTxRelay>[1]
    const chain = {} as unknown as Parameters<typeof dispatchTxRelay>[3]
    const relay = (sponsorSpaceId?: string) =>
      dispatchTxRelay(
        createMockSafeTransaction({ to: safeAddress, data: '0x', value: '0', operation: 0 }),
        safe,
        'multisig_0x1',
        chain,
        undefined,
        undefined,
        undefined,
        sponsorSpaceId,
      )

    beforeEach(() => {
      jest.spyOn(safeContracts, 'getReadOnlyCurrentGnosisSafeContract').mockResolvedValue({
        encode: jest.fn(() => '0xabcd'),
      } as unknown as Awaited<ReturnType<typeof safeContracts.getReadOnlyCurrentGnosisSafeContract>>)
    })

    it('types an unavailable gas payment option (409) on the chain route', async () => {
      server.use(
        http.post(`${GATEWAY_URL}/v1/chains/5/relay`, () =>
          HttpResponse.json(
            {
              code: 'GAS_PAYMENT_OPTION_UNAVAILABLE',
              requested: 'PAY_FROM_SAFE',
              reason: 'NOT_LISTED',
              available: [],
              message: 'Gas payment option PAY_FROM_SAFE is unavailable.',
              statusCode: 409,
            },
            { status: 409 },
          ),
        ),
      )

      await expect(relay()).rejects.toMatchObject({
        name: 'GasPaymentOptionUnavailableError',
        requested: 'PAY_FROM_SAFE',
        reason: 'NOT_LISTED',
        available: [],
        message: 'Gas payment option PAY_FROM_SAFE is unavailable.',
      })
      expect(txEvents.txDispatch).toHaveBeenCalledWith(
        'FAILED',
        expect.objectContaining({ error: expect.objectContaining({ name: 'GasPaymentOptionUnavailableError' }) }),
      )
    })

    it('types a spent daily limit (429) on the chain route', async () => {
      server.use(
        http.post(`${GATEWAY_URL}/v1/chains/5/relay`, () =>
          HttpResponse.json({ message: 'Relay limit reached', statusCode: 429 }, { status: 429 }),
        ),
      )

      await expect(relay()).rejects.toMatchObject({ name: 'RelayLimitReachedError', message: 'Relay limit reached' })
    })

    it('types a missing relayer (403) on the chain route', async () => {
      server.use(
        http.post(`${GATEWAY_URL}/v1/chains/5/relay`, () =>
          HttpResponse.json({ message: 'No relayer defined', statusCode: 403 }, { status: 403 }),
        ),
      )

      await expect(relay()).rejects.toMatchObject({ name: 'RelayerUnavailableError', message: 'No relayer defined' })
    })

    it('types a 409 on the space route and re-reads the Workspace entitlements', async () => {
      const entitlementsRead = jest.fn()
      server.use(
        http.post(`${GATEWAY_URL}/v1/spaces/space-1/chains/5/relay`, () =>
          HttpResponse.json(
            {
              code: 'GAS_PAYMENT_OPTION_UNAVAILABLE',
              requested: 'SUBSCRIPTION',
              reason: 'NOT_A_WORKSPACE_SAFE',
              available: ['FREE_DAILY_LIMIT', 'SUBSCRIPTION'],
              message: 'Safe is not in the Workspace.',
              statusCode: 409,
            },
            { status: 409 },
          ),
        ),
        http.get(`${GATEWAY_URL}/v1/spaces/space-1/entitlements`, () => {
          entitlementsRead()
          return HttpResponse.json({ plan: null, entitlements: [] })
        }),
      )

      await expect(relay('space-1')).rejects.toMatchObject({
        name: 'GasPaymentOptionUnavailableError',
        requested: 'SUBSCRIPTION',
        reason: 'NOT_A_WORKSPACE_SAFE',
        available: ['FREE_DAILY_LIMIT', 'SUBSCRIPTION'],
      })
      await waitFor(() => expect(entitlementsRead).toHaveBeenCalledTimes(1))
    })

    it('leaves a 403 on the space route untyped', async () => {
      server.use(
        http.post(`${GATEWAY_URL}/v1/spaces/space-1/chains/5/relay`, () =>
          HttpResponse.json({ message: 'Forbidden', statusCode: 403 }, { status: 403 }),
        ),
      )

      await expect(relay('space-1')).rejects.toMatchObject({ name: 'Error' })
    })
  })

  describe('dispatchBatchExecutionRelay', () => {
    it('should relay a batch execution', async () => {
      const mockMultisendAddress = zeroPadValue('0x1234', 20)
      const safeAddress = toBeHex('0x567', 20)

      const txDetails1 = {
        txId: 'multisig_0x01',
        detailedExecutionInfo: {
          type: 'MULTISIG',
        },
      } as TransactionDetails

      const txDetails2 = {
        txId: 'multisig_0x02',
        detailedExecutionInfo: {
          type: 'MULTISIG',
        },
      } as TransactionDetails

      const txs = [txDetails1, txDetails2]

      const expectedData = '0xfefe'

      const multisendContractMock = {
        encode: jest.fn(() => expectedData),
        getAddress: () => mockMultisendAddress,
      } as unknown as MultiSendCallOnlyContractImplementationType

      jest
        .spyOn(safeContracts, 'getReadOnlyMultiSendCallOnlyContract')
        .mockImplementation(() => multisendContractMock as any)

      const mockTaskId = '0xdead1'

      // Setup MSW handler for relay endpoint
      server.use(
        http.post(`${GATEWAY_URL}/v1/chains/5/relay`, () => {
          return HttpResponse.json({ taskId: mockTaskId })
        }),
      )

      await dispatchBatchExecutionRelay(txs, multisendContractMock, '0x1234', '5', safeAddress, '1.3.0')

      expect(txEvents.txDispatch).toHaveBeenCalledWith('RELAYING', {
        txId: 'multisig_0x01',
        groupKey: '0x1234',
        taskId: mockTaskId,
        chainId: '5',
        safeAddress,
      })
      expect(txEvents.txDispatch).toHaveBeenCalledWith('RELAYING', {
        txId: 'multisig_0x02',
        groupKey: '0x1234',
        taskId: mockTaskId,
        chainId: '5',
        safeAddress,
      })
    })

    it("relays the batch at the Workspace's expense when a sponsoring space is given", async () => {
      const mockMultisendAddress = zeroPadValue('0x1234', 20)
      const safeAddress = toBeHex('0x567', 20)
      const txs = [{ txId: 'multisig_0x01', detailedExecutionInfo: { type: 'MULTISIG' } } as TransactionDetails]
      const multisendContractMock = {
        encode: jest.fn(() => '0xfefe'),
        getAddress: () => mockMultisendAddress,
      } as unknown as MultiSendCallOnlyContractImplementationType

      let receivedBody: SpaceRelayDto | undefined
      server.use(
        http.post(`${GATEWAY_URL}/v1/spaces/space-1/chains/5/relay`, async ({ request }) => {
          receivedBody = (await request.json()) as SpaceRelayDto
          return HttpResponse.json({ taskId: '0xspace' })
        }),
      )

      await dispatchBatchExecutionRelay(txs, multisendContractMock, '0x1234', '5', safeAddress, '1.3.0', 'space-1')

      expect(receivedBody).toEqual({ to: mockMultisendAddress, data: '0xfefe', version: '1.3.0' })
      expect(txEvents.txDispatch).toHaveBeenCalledWith('RELAYING', expect.objectContaining({ taskId: '0xspace' }))
    })

    it('types an unavailable gas payment option (409) for a batch', async () => {
      const safeAddress = toBeHex('0x567', 20)
      const txs = [{ txId: 'multisig_0x01', detailedExecutionInfo: { type: 'MULTISIG' } } as TransactionDetails]
      const multisendContractMock = {
        encode: jest.fn(() => '0xfefe'),
        getAddress: () => zeroPadValue('0x1234', 20),
      } as unknown as MultiSendCallOnlyContractImplementationType
      server.use(
        http.post(`${GATEWAY_URL}/v1/chains/5/relay`, () =>
          HttpResponse.json(
            {
              code: 'GAS_PAYMENT_OPTION_UNAVAILABLE',
              requested: 'PAY_FROM_SAFE',
              reason: 'NO_RELAYER',
              available: [],
              message: 'Gas payment option PAY_FROM_SAFE is unavailable.',
              statusCode: 409,
            },
            { status: 409 },
          ),
        ),
      )

      await expect(
        dispatchBatchExecutionRelay(txs, multisendContractMock, '0x1234', '5', safeAddress, '1.3.0'),
      ).rejects.toMatchObject({
        name: 'GasPaymentOptionUnavailableError',
        requested: 'PAY_FROM_SAFE',
        reason: 'NO_RELAYER',
      })
      expect(txEvents.txDispatch).toHaveBeenCalledWith(
        'FAILED',
        expect.objectContaining({
          txId: 'multisig_0x01',
          error: expect.objectContaining({ name: 'GasPaymentOptionUnavailableError' }),
        }),
      )
    })
  })

  describe('nested Safe signing/execution', () => {
    const PARENT_SAFE = toBeHex('0xabc', 20)
    const CHILD_SAFE = toBeHex('0xdef', 20)
    const CHILD_SAFE_TX_HASH = '0x1234567890'

    const captureChildDeclaredOnSend = (response: string) => {
      const seen: Array<DeclaredAttribution | undefined> = []
      jest.mocked(MockEip1193Provider.request).mockImplementation(async () => {
        seen.push(getChildDeclared(CHILD_SAFE_TX_HASH))
        return response
      })
      return seen
    }

    const captureChildWorkspaceNoteOnSend = (response: string) => {
      const seen: Array<WorkspaceNoteProposal | undefined> = []
      jest.mocked(MockEip1193Provider.request).mockImplementation(async () => {
        seen.push(getChildWorkspaceNote(CHILD_SAFE_TX_HASH))
        return response
      })
      return seen
    }

    it('dispatchOnChainSigning emits NESTED_SAFE_TX_CREATED with executed=false when the parent only queues the approveHash', async () => {
      jest.spyOn(sdk, 'prepareApproveTxHash').mockResolvedValue('0xapprovehashdata')
      const parentSafeTxHash = zeroPadValue('0x01', 32)
      ;(MockEip1193Provider.request as jest.Mock).mockResolvedValue(parentSafeTxHash)

      const safeTx = await createTx({ to: '0x123', value: '1', data: '0x0', nonce: 1 })

      await dispatchOnChainSigning(safeTx, 'tx_id_123', MockEip1193Provider, '1', PARENT_SAFE, CHILD_SAFE, true, false)

      expect(txEvents.txDispatch).toHaveBeenCalledWith(
        'NESTED_SAFE_TX_CREATED',
        expect.objectContaining({
          txId: 'tx_id_123',
          txHashOrParentSafeTxHash: parentSafeTxHash,
          parentSafeAddress: PARENT_SAFE,
          executed: false,
          method: 'approveHash',
        }),
      )
    })

    it('dispatchOnChainSigning emits NESTED_SAFE_TX_CREATED with executed=true when the parent executes immediately', async () => {
      jest.spyOn(sdk, 'prepareApproveTxHash').mockResolvedValue('0xapprovehashdata')
      const onChainTxHash = zeroPadValue('0x02', 32)
      ;(MockEip1193Provider.request as jest.Mock).mockResolvedValue(onChainTxHash)

      const safeTx = await createTx({ to: '0x123', value: '1', data: '0x0', nonce: 1 })

      await dispatchOnChainSigning(safeTx, 'tx_id_123', MockEip1193Provider, '1', PARENT_SAFE, CHILD_SAFE, true, true)

      expect(txEvents.txDispatch).toHaveBeenCalledWith(
        'NESTED_SAFE_TX_CREATED',
        expect.objectContaining({
          txHashOrParentSafeTxHash: onChainTxHash,
          parentSafeAddress: PARENT_SAFE,
          executed: true,
        }),
      )
    })

    it('dispatchOnChainSigning does NOT emit NESTED_SAFE_TX_CREATED for a non-Safe smart-account signer', async () => {
      jest.spyOn(sdk, 'prepareApproveTxHash').mockResolvedValue('0xapprovehashdata')
      ;(MockEip1193Provider.request as jest.Mock).mockResolvedValue(zeroPadValue('0x05', 32))

      const safeTx = await createTx({ to: '0x123', value: '1', data: '0x0', nonce: 1 })

      // isSafeSigner = false → non-Safe smart account (e.g. Argent/AA): keeps the plain flow.
      await dispatchOnChainSigning(safeTx, 'tx_id_123', MockEip1193Provider, '1', PARENT_SAFE, CHILD_SAFE, false, false)

      expect(txEvents.txDispatch).toHaveBeenCalledWith('ONCHAIN_SIGNATURE_SUCCESS', expect.anything())
      expect(txEvents.txDispatch).not.toHaveBeenCalledWith('NESTED_SAFE_TX_CREATED', expect.anything())
    })

    it('dispatchTxExecution emits NESTED_SAFE_TX_CREATED instead of PROCESSING when a smart-account executor only queues the execTransaction', async () => {
      jest.spyOn(sdk, 'prepareTxExecution').mockResolvedValue('0xexecdata')
      const parentSafeTxHash = zeroPadValue('0x03', 32)
      ;(MockEip1193Provider.request as jest.Mock).mockResolvedValue(parentSafeTxHash)

      const safeTx = await createTx({ to: '0x123', value: '1', data: '0x0', nonce: 1 })

      await dispatchTxExecution(
        '1',
        safeTx,
        { nonce: 1 },
        'tx_id_123',
        MockEip1193Provider,
        PARENT_SAFE,
        CHILD_SAFE,
        true, // isSmartAccount
        false, // executed
      )

      expect(txEvents.txDispatch).toHaveBeenCalledWith(
        'NESTED_SAFE_TX_CREATED',
        expect.objectContaining({
          txHashOrParentSafeTxHash: parentSafeTxHash,
          parentSafeAddress: PARENT_SAFE,
          executed: false,
          method: 'execTransaction',
        }),
      )
      expect(txEvents.txDispatch).not.toHaveBeenCalledWith('PROCESSING', expect.anything())
      expect(txEvents.txDispatch).not.toHaveBeenCalledWith('EXECUTING', expect.anything())
    })

    it('dispatchTxExecution derives and returns the deterministic CGW id when no txId is given', async () => {
      jest.spyOn(sdk, 'prepareTxExecution').mockResolvedValue('0xexecdata')
      ;(MockEip1193Provider.request as jest.Mock).mockResolvedValue(zeroPadValue('0x03', 32))

      const safeTx = await createTx({ to: '0x123', value: '1', data: '0x0', nonce: 1 })
      const expectedId = `multisig_${CHILD_SAFE}_0x1234567890`

      const txId = await dispatchTxExecution(
        '1',
        safeTx,
        { nonce: 1 },
        undefined,
        MockEip1193Provider,
        PARENT_SAFE,
        CHILD_SAFE,
        true, // isSmartAccount
        false, // executed
      )

      expect(txId).toBe(expectedId)
      expect(txEvents.txDispatch).toHaveBeenCalledWith(
        'NESTED_SAFE_TX_CREATED',
        expect.objectContaining({ txId: expectedId }),
      )
    })

    describe('nested tx envelope appending', () => {
      const APPROVE_HASH_CALLDATA = concat(['0xd4d9bdcd', zeroPadValue('0x0badc0de', 32)])

      const buildSafeTx = () => createMockSafeTransaction({ to: toBeHex('0x123', 20), data: '0xabcdef', value: '1' })

      const getSentData = (): string => (MockEip1193Provider.request as jest.Mock).mock.calls[0][0].params[0].data

      beforeEach(() => {
        jest.spyOn(sdk, 'prepareApproveTxHash').mockResolvedValue(APPROVE_HASH_CALLDATA)
        ;(MockEip1193Provider.request as jest.Mock).mockResolvedValue(zeroPadValue('0x01', 32))
      })

      it("exposes the child flow's attribution to the parent Safe only while the approveHash is sent", async () => {
        const seen = captureChildDeclaredOnSend(zeroPadValue('0x01', 32))
        const declared = declaredAttributionBuilder().build()

        await dispatchOnChainSigning(
          buildSafeTx(),
          undefined,
          MockEip1193Provider,
          '1',
          PARENT_SAFE,
          CHILD_SAFE,
          true,
          false,
          '1.3.0',
          undefined,
          declared,
        )

        expect(seen).toEqual([declared])
        expect(getChildDeclared(CHILD_SAFE_TX_HASH)).toBeUndefined()
      })

      it("exposes the child flow's Workspace note to the parent Safe only while the approveHash is sent", async () => {
        const seen = captureChildWorkspaceNoteOnSend(zeroPadValue('0x01', 32))
        const workspaceNote = workspaceNoteProposalBuilder().build()

        await dispatchOnChainSigning(
          buildSafeTx(),
          undefined,
          MockEip1193Provider,
          '1',
          PARENT_SAFE,
          CHILD_SAFE,
          true,
          false,
          '1.3.0',
          undefined,
          undefined,
          workspaceNote,
        )

        expect(seen).toEqual([workspaceNote])
        expect(getChildWorkspaceNote(CHILD_SAFE_TX_HASH)).toBeUndefined()
      })

      it('appends the child tx envelope for a Safe signer when the child Safe is >= 1.3.0', async () => {
        const safeTx = buildSafeTx()

        await dispatchOnChainSigning(
          safeTx,
          'tx_id_123',
          MockEip1193Provider,
          '1',
          PARENT_SAFE,
          CHILD_SAFE,
          true,
          false,
          '1.3.0',
        )

        const expectedPayload = encodeNestedTxPayload([{ chainId: '1', safe: CHILD_SAFE, ...safeTx.data }])
        expect(getSentData()).toBe(concat([APPROVE_HASH_CALLDATA, expectedPayload]))
      })

      it('keeps plain 36-byte calldata for a non-Safe smart-account signer', async () => {
        await dispatchOnChainSigning(
          buildSafeTx(),
          'tx_id_123',
          MockEip1193Provider,
          '1',
          PARENT_SAFE,
          CHILD_SAFE,
          false,
          false,
          '1.4.1',
        )

        expect(getSentData()).toBe(APPROVE_HASH_CALLDATA)
      })

      it('keeps plain calldata when the child Safe is < 1.3.0', async () => {
        await dispatchOnChainSigning(
          buildSafeTx(),
          'tx_id_123',
          MockEip1193Provider,
          '1',
          PARENT_SAFE,
          CHILD_SAFE,
          true,
          false,
          '1.1.1',
        )

        expect(getSentData()).toBe(APPROVE_HASH_CALLDATA)
      })

      it('keeps plain calldata when the child Safe version is unknown', async () => {
        await dispatchOnChainSigning(
          buildSafeTx(),
          'tx_id_123',
          MockEip1193Provider,
          '1',
          PARENT_SAFE,
          CHILD_SAFE,
          true,
          false,
          null,
        )

        expect(getSentData()).toBe(APPROVE_HASH_CALLDATA)
      })
    })

    describe('nested tx envelope appending on execution', () => {
      const EXEC_CALLDATA = '0x6a761202' + '00'.repeat(64)

      const buildSafeTx = () => createMockSafeTransaction({ to: toBeHex('0x123', 20), data: '0xabcdef', value: '1' })

      const getSentData = (): string => (MockEip1193Provider.request as jest.Mock).mock.calls[0][0].params[0].data

      const execute = (safeTx: SafeTransaction, isSafeSigner: boolean, safeVersion: string | null) =>
        dispatchTxExecution(
          '1',
          safeTx,
          { nonce: 1 },
          'tx_id_123',
          MockEip1193Provider,
          PARENT_SAFE,
          CHILD_SAFE,
          true,
          false,
          isSafeSigner,
          safeVersion,
        )

      beforeEach(() => {
        jest.spyOn(sdk, 'prepareTxExecution').mockResolvedValue(EXEC_CALLDATA)
        ;(MockEip1193Provider.request as jest.Mock).mockResolvedValue(zeroPadValue('0x01', 32))
      })

      it("exposes the child flow's attribution to the parent Safe only while the execTransaction is sent", async () => {
        const seen = captureChildDeclaredOnSend(zeroPadValue('0x01', 32))
        const declared = declaredAttributionBuilder().build()

        await dispatchTxExecution(
          '1',
          buildSafeTx(),
          { nonce: 1 },
          undefined,
          MockEip1193Provider,
          PARENT_SAFE,
          CHILD_SAFE,
          true,
          false,
          true,
          '1.3.0',
          undefined,
          declared,
        )

        expect(seen).toEqual([declared])
        expect(getChildDeclared(CHILD_SAFE_TX_HASH)).toBeUndefined()
      })

      it("exposes the child flow's Workspace note to the parent Safe only while the execTransaction is sent", async () => {
        const seen = captureChildWorkspaceNoteOnSend(zeroPadValue('0x01', 32))
        const workspaceNote = workspaceNoteProposalBuilder().build()

        await dispatchTxExecution(
          '1',
          buildSafeTx(),
          { nonce: 1 },
          undefined,
          MockEip1193Provider,
          PARENT_SAFE,
          CHILD_SAFE,
          true,
          false,
          true,
          '1.3.0',
          undefined,
          undefined,
          workspaceNote,
        )

        expect(seen).toEqual([workspaceNote])
        expect(getChildWorkspaceNote(CHILD_SAFE_TX_HASH)).toBeUndefined()
      })

      it('appends the child tx envelope for a Safe executor when the child Safe is >= 1.3.0', async () => {
        const safeTx = buildSafeTx()

        await execute(safeTx, true, '1.3.0')

        const expectedPayload = encodeNestedTxPayload([{ chainId: '1', safe: CHILD_SAFE, ...safeTx.data }])
        expect(getSentData()).toBe(concat([EXEC_CALLDATA, expectedPayload]))
      })

      it('keeps plain calldata for a non-Safe smart-account executor', async () => {
        await execute(buildSafeTx(), false, '1.4.1')

        expect(getSentData()).toBe(EXEC_CALLDATA)
      })

      it('keeps plain calldata when the child Safe is < 1.3.0 or the version is unknown', async () => {
        await execute(buildSafeTx(), true, '1.1.1')
        expect(getSentData()).toBe(EXEC_CALLDATA)
        ;(MockEip1193Provider.request as jest.Mock).mockClear()

        await execute(buildSafeTx(), true, null)
        expect(getSentData()).toBe(EXEC_CALLDATA)
      })

      it('does not append an envelope when an EOA executes directly', async () => {
        await dispatchTxExecution(
          '1',
          buildSafeTx(),
          { nonce: 1 },
          'tx_id_123',
          MockEip1193Provider,
          SIGNER_ADDRESS,
          CHILD_SAFE,
          false,
          true,
          false,
          '1.3.0',
        )

        expect(MockEip1193Provider.request).not.toHaveBeenCalled()
        expect(mockSafeSDK.executeTransaction).toHaveBeenCalled()
      })
    })

    describe('dispatchOnChainSigning txId derivation', () => {
      const buildSafeTx = () => createMockSafeTransaction({ to: toBeHex('0x123', 20), data: '0xabcdef', value: '1' })

      beforeEach(() => {
        jest
          .spyOn(sdk, 'prepareApproveTxHash')
          .mockResolvedValue(concat(['0xd4d9bdcd', zeroPadValue('0x0badc0de', 32)]))
        ;(MockEip1193Provider.request as jest.Mock).mockResolvedValue(zeroPadValue('0x01', 32))
      })

      it('returns the given txId unchanged', async () => {
        const txId = await dispatchOnChainSigning(
          buildSafeTx(),
          'tx_id_123',
          MockEip1193Provider,
          '1',
          PARENT_SAFE,
          CHILD_SAFE,
          true,
          false,
          '1.3.0',
        )

        expect(txId).toBe('tx_id_123')
      })

      it('derives the deterministic CGW id when no txId is given (envelope flow skips the proposal)', async () => {
        const expectedId = `multisig_${CHILD_SAFE}_0x1234567890`

        const txId = await dispatchOnChainSigning(
          buildSafeTx(),
          undefined,
          MockEip1193Provider,
          '1',
          PARENT_SAFE,
          CHILD_SAFE,
          true,
          false,
          '1.3.0',
        )

        expect(txId).toBe(expectedId)
        expect(txEvents.txDispatch).toHaveBeenCalledWith(
          'NESTED_SAFE_TX_CREATED',
          expect.objectContaining({ txId: expectedId }),
        )
      })
    })

    describe('dispatchNestedTxCreation', () => {
      const PARENT_SAFE_TX_HASH = zeroPadValue('0x0abc', 32)
      const wallet = {
        label: 'MetaMask',
        address: SIGNER_ADDRESS,
        chainId: '4',
        provider: MockEip1193Provider,
      } as ConnectedWallet

      const eoaSignature = new EthSafeSignature(SIGNER_ADDRESS, `0x${'ab'.repeat(64)}1b`)

      // Records the order of the three steps so the test can assert nothing is queued out of turn
      const trackProposals = (calls: string[]) => {
        const bodies: Array<Record<string, unknown>> = []
        server.use(
          http.post(`${GATEWAY_URL}/v1/chains/4/transactions/${CHILD_SAFE}/propose`, async ({ request }) => {
            calls.push('propose-child')
            bodies.push((await request.json()) as Record<string, unknown>)
            return HttpResponse.json({
              txId: 'multisig_child',
              txInfo: { type: 'Custom', to: { value: '0x123' }, dataSize: '100', isCancellation: false },
              timestamp: Date.now(),
              txStatus: 'AWAITING_CONFIRMATIONS',
            })
          }),
        )
        return bodies
      }

      const createNestedTx = (
        executed = false,
        declared?: DeclaredAttribution,
        workspaceNote?: WorkspaceNoteProposal,
      ) =>
        dispatchNestedTxCreation({
          safeTx: createMockSafeTransaction({ to: toBeHex('0x123', 20), data: '0x' }),
          wallet,
          parentSafeAddress: PARENT_SAFE,
          parentProvider: MockEip1193Provider,
          chainId: '4',
          safeAddress: CHILD_SAFE,
          executed,
          declared,
          workspaceNote,
        })

      beforeEach(() => {
        jest.spyOn(sdk, 'prepareApproveTxHash').mockResolvedValue('0xapprovehashdata')
      })

      it('signs the child hash with the EOA, requests the parent approval, then proposes the signed child', async () => {
        const calls: string[] = []
        const bodies = trackProposals(calls)
        ;(mockSafeSDK.signTypedData as jest.Mock).mockImplementation(async () => {
          calls.push('sign-child')
          return eoaSignature
        })
        ;(MockEip1193Provider.request as jest.Mock).mockImplementation(async () => {
          calls.push('approve-hash')
          return PARENT_SAFE_TX_HASH
        })

        const txId = await createNestedTx()

        expect(txId).toBe('multisig_child')
        expect(calls).toEqual(['sign-child', 'approve-hash', 'propose-child'])
        expect(MockEip1193Provider.request).toHaveBeenCalledWith({
          method: 'eth_sendTransaction',
          params: [{ from: PARENT_SAFE, to: CHILD_SAFE, data: '0xapprovehashdata', gas: undefined }],
        })
        expect(bodies[0]).toEqual(expect.objectContaining({ sender: SIGNER_ADDRESS }))
        expect(bodies[0].signature).toBeTruthy()
        expect(txEvents.txDispatch).toHaveBeenCalledWith(
          'NESTED_SAFE_TX_CREATED',
          expect.objectContaining({
            txId: 'multisig_child',
            chainId: '4',
            safeAddress: CHILD_SAFE,
            txHashOrParentSafeTxHash: PARENT_SAFE_TX_HASH,
            parentSafeAddress: PARENT_SAFE,
            executed: false,
            method: 'approveHash',
          }),
        )
      })

      it('proposes the child with the declared attribution', async () => {
        const bodies = trackProposals([])
        jest.mocked(mockSafeSDK.signTypedData).mockResolvedValue(eoaSignature)
        jest.mocked(MockEip1193Provider.request).mockResolvedValue(PARENT_SAFE_TX_HASH)
        const declared = declaredAttributionBuilder().build()

        await createNestedTx(false, declared)

        expect(bodies[0].declared).toEqual(declared)
      })

      it('proposes the child through the Workspace with its note', async () => {
        const workspaceNote = workspaceNoteProposalBuilder().build()
        const bodies: Array<Record<string, unknown>> = []
        server.use(
          http.post(
            `${GATEWAY_URL}/v1/spaces/${workspaceNote.spaceId}/transactions/4/${CHILD_SAFE}/propose`,
            async ({ request }) => {
              bodies.push((await request.json()) as Record<string, unknown>)
              return HttpResponse.json({
                txId: 'multisig_child',
                txStatus: 'AWAITING_CONFIRMATIONS',
                workspaceNote: {},
              })
            },
          ),
        )
        jest.mocked(mockSafeSDK.signTypedData).mockResolvedValue(eoaSignature)
        jest.mocked(MockEip1193Provider.request).mockResolvedValue(PARENT_SAFE_TX_HASH)

        const txId = await createNestedTx(false, undefined, workspaceNote)

        expect(txId).toBe('multisig_child')
        expect(bodies).toHaveLength(1)
        expect(bodies[0].workspaceNote).toBe(workspaceNote.text)
      })

      it("exposes the child flow's attribution to the parent Safe only while the approveHash is sent", async () => {
        trackProposals([])
        jest.mocked(mockSafeSDK.signTypedData).mockResolvedValue(eoaSignature)
        const seen = captureChildDeclaredOnSend(PARENT_SAFE_TX_HASH)
        const declared = declaredAttributionBuilder().build()

        await createNestedTx(false, declared)

        expect(seen).toEqual([declared])
        expect(getChildDeclared(CHILD_SAFE_TX_HASH)).toBeUndefined()
      })

      it('marks the tx executed when the parent executes the approveHash immediately', async () => {
        trackProposals([])
        ;(mockSafeSDK.signTypedData as jest.Mock).mockResolvedValue(eoaSignature)
        ;(MockEip1193Provider.request as jest.Mock).mockResolvedValue(PARENT_SAFE_TX_HASH)

        await createNestedTx(true)

        expect(txEvents.txDispatch).toHaveBeenCalledWith(
          'NESTED_SAFE_TX_CREATED',
          expect.objectContaining({ executed: true }),
        )
      })

      it('does not propose the child when the parent approval is rejected', async () => {
        const calls: string[] = []
        trackProposals(calls)
        ;(mockSafeSDK.signTypedData as jest.Mock).mockResolvedValue(eoaSignature)
        ;(MockEip1193Provider.request as jest.Mock).mockRejectedValue(new Error('User rejected'))

        await expect(createNestedTx()).rejects.toThrow('User rejected')

        expect(calls).toEqual([])
        expect(txEvents.txDispatch).not.toHaveBeenCalledWith('NESTED_SAFE_TX_CREATED', expect.anything())
      })

      it('does not request the parent approval when the EOA rejects signing the child hash', async () => {
        const calls: string[] = []
        trackProposals(calls)
        ;(mockSafeSDK.signTypedData as jest.Mock).mockRejectedValue(new Error('User rejected'))

        await expect(createNestedTx()).rejects.toThrow('User rejected')

        expect(MockEip1193Provider.request).not.toHaveBeenCalled()
        expect(calls).toEqual([])
      })
    })
  })
})
