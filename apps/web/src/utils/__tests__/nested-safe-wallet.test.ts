import { concat, getAddress, keccak256, toBeHex, type JsonRpcProvider } from 'ethers'
import type { NextRouter } from 'next/router'
import type { SafeState } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import { getNestedWallet, type ChosenParentSafeNonce } from '../nested-safe-wallet'
import * as safeCoreSDK from '@/hooks/coreSDK/safeCoreSDK'
import * as wallets from '@/utils/wallets'
import * as txSenderSdk from '@/services/tx/tx-sender/sdk'
import * as transactions from '@/utils/transactions'
import type { ConnectedWallet } from '@/hooks/wallets/useOnboard'
import type Safe from '@safe-global/protocol-kit'
import type { SafeTransaction } from '@safe-global/types-kit'
import { Safe__factory } from '@safe-global/utils/types/contracts'
import {
  APPROVE_HASH_SELECTOR,
  type NestedTxEnvelope,
  deriveEnvelopeSafeTxHash,
  encodeNestedTxPayload,
} from '@/services/tx/nestedTxEnvelope'
import { withChildDeclared } from '@/services/tx/nestedSignerDeclared'
import { withChildWorkspaceNote } from '@/services/tx/nestedSignerWorkspaceNote'
import { workspaceNoteProposalBuilder } from '@/tests/builders/workspaceNote'
import { declaredAttributionBuilder } from '@/tests/builders/declaredAttribution'

jest.mock('@/services/tx/proposeTransaction', () => ({
  __esModule: true,
  default: jest.fn(() => Promise.resolve({ txId: 'tx_id' })),
}))

const PARENT_SAFE = getAddress(toBeHex('0xabc', 20))
const CHILD_SAFE = getAddress(toBeHex('0xdef', 20))
const SIGNER = getAddress(toBeHex('0x111', 20))
const ZERO_ADDRESS = getAddress(toBeHex('0x0', 20))

const childEnvelope: NestedTxEnvelope = {
  chainId: '1',
  safe: CHILD_SAFE,
  nonce: 7,
  to: getAddress(toBeHex('0x123', 20)),
  value: '1000000000000000000',
  data: '0xabcdef',
  operation: 0,
  safeTxGas: '0',
  baseGas: '0',
  gasPrice: '0',
  gasToken: ZERO_ADDRESS,
  refundReceiver: ZERO_ADDRESS,
}

const safeInfo = {
  chainId: '1',
  address: { value: PARENT_SAFE },
  version: '1.3.0',
  implementationVersionState: 'UP_TO_DATE',
  implementation: { value: toBeHex('0x222', 20) },
  threshold: 2,
  deployed: true,
} as unknown as SafeState

const actualWallet = {
  address: SIGNER,
  chainId: '1',
  provider: {} as ConnectedWallet['provider'],
} as ConnectedWallet

describe('getNestedWallet send', () => {
  const mockCreateTransaction = jest.fn<
    SafeTransaction,
    [
      {
        transactions: { to: string; value: string; data: string; operation: number }[]
        options?: { nonce?: number }
      },
    ]
  >(() => ({ data: { nonce: 1 }, signatures: new Map(), addSignature: jest.fn() }) as unknown as SafeTransaction)

  const mockConnectedSdk = {
    createTransaction: mockCreateTransaction,
    getTransactionHash: jest.fn(() => Promise.resolve(keccak256('0x01'))),
    approveTransactionHash: jest.fn(() => Promise.resolve({ hash: '0xhash' })),
    executeTransaction: jest.fn(() => Promise.resolve({ hash: '0xhash' })),
  } as unknown as Safe

  const chosenNonceOf = (initialNonce?: number): ChosenParentSafeNonce => {
    let nonce = initialNonce
    return {
      get: () => nonce,
      clear: () => {
        nonce = undefined
      },
    }
  }

  const sendTransaction = async (data: string, chosenNonce = chosenNonceOf(), isZkChain = false) => {
    const nestedWallet = getNestedWallet(actualWallet, safeInfo, {} as JsonRpcProvider, {} as NextRouter, {
      chosenNonce,
      isZkChain,
    })
    return nestedWallet.provider?.request({
      method: 'eth_sendTransaction',
      params: [{ from: PARENT_SAFE, to: CHILD_SAFE, value: '0x0', data }],
    })
  }

  const getCreatedTxData = (): string => mockCreateTransaction.mock.calls[0][0].transactions[0].data

  beforeEach(() => {
    jest.clearAllMocks()

    jest.spyOn(safeCoreSDK, 'initSafeSDK').mockResolvedValue({
      connect: jest.fn(() => Promise.resolve(mockConnectedSdk)),
    } as unknown as Safe)
    jest.spyOn(wallets, 'isSmartContractWallet').mockResolvedValue(true)
    jest.spyOn(txSenderSdk, 'tryOffChainTxSigning').mockResolvedValue({} as SafeTransaction)
    jest.spyOn(transactions, 'getNonces').mockResolvedValue({ currentNonce: 51, recommendedNonce: 51 })
  })

  it('builds the Safe SDK with the zk flag of the chain', async () => {
    await sendTransaction('0xdeadbeef', chosenNonceOf(), true)

    expect(safeCoreSDK.initSafeSDK).toHaveBeenCalledWith(expect.objectContaining({ isZkChain: true }))
  })

  it('queues the nested Safe tx after its pending txs instead of reusing the on-chain nonce', async () => {
    jest.spyOn(transactions, 'getNonces').mockResolvedValue({ currentNonce: 51, recommendedNonce: 52 })

    await sendTransaction(concat([APPROVE_HASH_SELECTOR, keccak256('0x01')]))

    expect(mockCreateTransaction.mock.calls[0][0].options?.nonce).toBe(52)
    expect(transactions.getNonces).toHaveBeenCalledWith(safeInfo.chainId, PARENT_SAFE)
  })

  it('uses the nonce the user chose for the parent Safe tx instead of the recommended one', async () => {
    jest.spyOn(transactions, 'getNonces').mockResolvedValue({ currentNonce: 51, recommendedNonce: 52 })

    await sendTransaction(concat([APPROVE_HASH_SELECTOR, keccak256('0x01')]), chosenNonceOf(51))

    expect(mockCreateTransaction.mock.calls[0][0].options?.nonce).toBe(51)
    expect(transactions.getNonces).not.toHaveBeenCalled()
  })

  it('uses the chosen parent Safe nonce for one tx only', async () => {
    jest.spyOn(transactions, 'getNonces').mockResolvedValue({ currentNonce: 51, recommendedNonce: 52 })
    const chosenNonce = chosenNonceOf(51)

    await sendTransaction('0xdeadbeef', chosenNonce)
    await sendTransaction('0xdeadbeef', chosenNonce)

    expect(mockCreateTransaction.mock.calls.map(([args]) => args.options?.nonce)).toEqual([51, 52])
  })

  it('keeps the chosen parent Safe nonce for a retry when the parent tx cannot be proposed', async () => {
    const proposeTxMock = jest.requireMock('@/services/tx/proposeTransaction').default as jest.Mock
    proposeTxMock.mockRejectedValueOnce(new Error('Gateway unavailable'))
    const chosenNonce = chosenNonceOf(51)

    await expect(sendTransaction('0xdeadbeef', chosenNonce)).rejects.toThrow('Gateway unavailable')

    expect(chosenNonce.get()).toBe(51)
  })

  it('creates no tx when the recommended nonce cannot be fetched', async () => {
    const proposeTxMock = jest.requireMock('@/services/tx/proposeTransaction').default as jest.Mock
    jest.spyOn(transactions, 'getNonces').mockRejectedValue(new Error('Gateway unavailable'))

    await expect(sendTransaction('0xdeadbeef')).rejects.toThrow('Gateway unavailable')
    expect(mockCreateTransaction).not.toHaveBeenCalled()
    expect(proposeTxMock).not.toHaveBeenCalled()
  })

  it('passes non-approveHash calldata through unchanged', async () => {
    await sendTransaction('0xdeadbeef')

    expect(getCreatedTxData()).toBe('0xdeadbeef')
  })

  it('passes plain 36-byte approveHash calldata through unchanged', async () => {
    const data = concat([APPROVE_HASH_SELECTOR, keccak256('0x01')])

    await sendTransaction(data)

    expect(getCreatedTxData()).toBe(data)
  })

  it('passes approveHash calldata with unknown trailing bytes through unchanged', async () => {
    const data = concat([APPROVE_HASH_SELECTOR, keccak256('0x01'), '0x001122'])

    await sendTransaction(data)

    expect(getCreatedTxData()).toBe(data)
  })

  it('throws when a decodable envelope does not match the approved hash', async () => {
    const data = concat([APPROVE_HASH_SELECTOR, keccak256('0x01'), encodeNestedTxPayload([childEnvelope])])

    await expect(sendTransaction(data)).rejects.toThrow('Nested transaction payload does not match the approved hash')
    expect(mockCreateTransaction).not.toHaveBeenCalled()
  })

  it('uses the stripped 36-byte calldata when the envelope verifies', async () => {
    const approvedHash = deriveEnvelopeSafeTxHash(childEnvelope)
    const data = concat([APPROVE_HASH_SELECTOR, approvedHash, encodeNestedTxPayload([childEnvelope])])

    await sendTransaction(data)

    expect(getCreatedTxData()).toBe(concat([APPROVE_HASH_SELECTOR, approvedHash]))
  })

  it('proposes the parent tx with the verified child tx attached', async () => {
    const proposeTxMock = jest.requireMock('@/services/tx/proposeTransaction').default as jest.Mock
    const approvedHash = deriveEnvelopeSafeTxHash(childEnvelope)
    const data = concat([APPROVE_HASH_SELECTOR, approvedHash, encodeNestedTxPayload([childEnvelope])])

    await sendTransaction(data)

    expect(proposeTxMock).toHaveBeenCalledWith(
      safeInfo.chainId,
      PARENT_SAFE,
      SIGNER,
      expect.anything(),
      expect.anything(),
      { nestedTransaction: childEnvelope, declared: undefined },
    )
  })

  describe('execTransaction envelope', () => {
    const execCalldata = Safe__factory.createInterface().encodeFunctionData('execTransaction', [
      childEnvelope.to,
      childEnvelope.value,
      childEnvelope.data,
      childEnvelope.operation,
      childEnvelope.safeTxGas,
      childEnvelope.baseGas,
      childEnvelope.gasPrice,
      childEnvelope.gasToken,
      childEnvelope.refundReceiver,
      concat([toBeHex(PARENT_SAFE, 32), toBeHex(0, 32), '0x01']),
    ])

    it('passes plain execTransaction calldata through unchanged and proposes without a child tx', async () => {
      const proposeTxMock = jest.requireMock('@/services/tx/proposeTransaction').default as jest.Mock

      await sendTransaction(execCalldata)

      expect(getCreatedTxData()).toBe(execCalldata)
      expect(proposeTxMock.mock.calls[0][5].nestedTransaction).toBeUndefined()
    })

    it('cannot attribute an execTransaction without envelope, as the child safeTxHash is not derivable', async () => {
      const proposeTxMock = jest.requireMock('@/services/tx/proposeTransaction').default as jest.Mock

      await withChildDeclared(deriveEnvelopeSafeTxHash(childEnvelope), declaredAttributionBuilder().build(), () =>
        sendTransaction(execCalldata),
      )

      expect(proposeTxMock).toHaveBeenCalledWith(
        safeInfo.chainId,
        PARENT_SAFE,
        SIGNER,
        expect.anything(),
        expect.anything(),
        { nestedTransaction: undefined, declared: undefined },
      )
    })

    it('throws when the envelope does not match the executed tx', async () => {
      const data = concat([execCalldata, encodeNestedTxPayload([{ ...childEnvelope, value: '1' }])])

      await expect(sendTransaction(data)).rejects.toThrow(
        'Nested transaction payload does not match the executed transaction',
      )
      expect(mockCreateTransaction).not.toHaveBeenCalled()
    })

    it('throws when the envelope names a different Safe than the called one', async () => {
      const data = concat([execCalldata, encodeNestedTxPayload([{ ...childEnvelope, safe: PARENT_SAFE }])])

      await expect(sendTransaction(data)).rejects.toThrow(
        'Nested transaction payload does not match the executed transaction',
      )
    })

    it('strips a verified envelope and proposes the parent tx with the child tx attached', async () => {
      const proposeTxMock = jest.requireMock('@/services/tx/proposeTransaction').default as jest.Mock
      const data = concat([execCalldata, encodeNestedTxPayload([childEnvelope])])

      await sendTransaction(data)

      expect(getCreatedTxData()).toBe(execCalldata)
      expect(proposeTxMock).toHaveBeenCalledWith(
        safeInfo.chainId,
        PARENT_SAFE,
        SIGNER,
        expect.anything(),
        expect.anything(),
        { nestedTransaction: childEnvelope, declared: undefined },
      )
    })

    it("proposes the parent tx with the child flow's attribution", async () => {
      const proposeTxMock = jest.requireMock('@/services/tx/proposeTransaction').default as jest.Mock
      const declared = declaredAttributionBuilder().build()
      const data = concat([execCalldata, encodeNestedTxPayload([childEnvelope])])

      await withChildDeclared(deriveEnvelopeSafeTxHash(childEnvelope), declared, () => sendTransaction(data))

      expect(proposeTxMock).toHaveBeenCalledWith(
        safeInfo.chainId,
        PARENT_SAFE,
        SIGNER,
        expect.anything(),
        expect.anything(),
        { nestedTransaction: childEnvelope, declared },
      )
    })

    it("proposes the parent tx with the child flow's Workspace note", async () => {
      const proposeTxMock = jest.requireMock('@/services/tx/proposeTransaction').default as jest.Mock
      const workspaceNote = workspaceNoteProposalBuilder().build()
      const data = concat([execCalldata, encodeNestedTxPayload([childEnvelope])])

      await withChildWorkspaceNote(deriveEnvelopeSafeTxHash(childEnvelope), workspaceNote, () => sendTransaction(data))

      expect(proposeTxMock.mock.lastCall?.[5]).toEqual(
        expect.objectContaining({ nestedTransaction: childEnvelope, workspaceNote }),
      )
    })
  })

  it('proposes the parent tx without a child tx when there is no envelope', async () => {
    const proposeTxMock = jest.requireMock('@/services/tx/proposeTransaction').default as jest.Mock
    const data = concat([APPROVE_HASH_SELECTOR, keccak256('0x01')])

    await sendTransaction(data)

    expect(proposeTxMock).toHaveBeenCalledWith(
      safeInfo.chainId,
      PARENT_SAFE,
      SIGNER,
      expect.anything(),
      expect.anything(),
      { nestedTransaction: undefined, declared: undefined },
    )
  })

  describe('child flow attribution', () => {
    it('proposes an approveHash with envelope with the attribution of the approved child tx', async () => {
      const declared = declaredAttributionBuilder().build()
      const approvedHash = deriveEnvelopeSafeTxHash(childEnvelope)
      const data = concat([APPROVE_HASH_SELECTOR, approvedHash, encodeNestedTxPayload([childEnvelope])])

      await withChildDeclared(approvedHash, declared, () => sendTransaction(data))

      expect(jest.requireMock('@/services/tx/proposeTransaction').default).toHaveBeenCalledWith(
        safeInfo.chainId,
        PARENT_SAFE,
        SIGNER,
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ declared }),
      )
    })

    it('proposes an approveHash without envelope with the attribution of the approved child tx', async () => {
      const declared = declaredAttributionBuilder().build()
      const approvedHash = keccak256('0x01')

      await withChildDeclared(approvedHash, declared, () =>
        sendTransaction(concat([APPROVE_HASH_SELECTOR, approvedHash])),
      )

      expect(jest.requireMock('@/services/tx/proposeTransaction').default).toHaveBeenCalledWith(
        safeInfo.chainId,
        PARENT_SAFE,
        SIGNER,
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ declared }),
      )
    })

    it('attributes the off-chain signed parent tx of an EOA owner', async () => {
      jest.spyOn(wallets, 'isSmartContractWallet').mockResolvedValue(false)
      const declared = declaredAttributionBuilder().build()
      const approvedHash = keccak256('0x01')

      await withChildDeclared(approvedHash, declared, () =>
        sendTransaction(concat([APPROVE_HASH_SELECTOR, approvedHash])),
      )

      expect(jest.requireMock('@/services/tx/proposeTransaction').default).toHaveBeenCalledWith(
        safeInfo.chainId,
        PARENT_SAFE,
        SIGNER,
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ declared }),
      )
    })

    it('does not attribute an approveHash of a different child tx', async () => {
      await withChildDeclared(keccak256('0x02'), declaredAttributionBuilder().build(), () =>
        sendTransaction(concat([APPROVE_HASH_SELECTOR, keccak256('0x01')])),
      )

      expect(jest.requireMock('@/services/tx/proposeTransaction').default).toHaveBeenCalledWith(
        safeInfo.chainId,
        PARENT_SAFE,
        SIGNER,
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ declared: undefined }),
      )
    })

    it('does not attribute a call that approves no child tx', async () => {
      await withChildDeclared(keccak256('0x01'), declaredAttributionBuilder().build(), () =>
        sendTransaction('0xdeadbeef'),
      )

      expect(jest.requireMock('@/services/tx/proposeTransaction').default).toHaveBeenCalledWith(
        safeInfo.chainId,
        PARENT_SAFE,
        SIGNER,
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ declared: undefined }),
      )
    })
  })

  describe('child flow Workspace note', () => {
    const proposedNote = () =>
      (jest.requireMock('@/services/tx/proposeTransaction').default as jest.Mock).mock.lastCall?.[5].workspaceNote

    it('proposes an approveHash with envelope with the Workspace note of the approved child tx', async () => {
      const workspaceNote = workspaceNoteProposalBuilder().build()
      const approvedHash = deriveEnvelopeSafeTxHash(childEnvelope)
      const data = concat([APPROVE_HASH_SELECTOR, approvedHash, encodeNestedTxPayload([childEnvelope])])

      await withChildWorkspaceNote(approvedHash, workspaceNote, () => sendTransaction(data))

      expect(jest.requireMock('@/services/tx/proposeTransaction').default).toHaveBeenCalledWith(
        safeInfo.chainId,
        PARENT_SAFE,
        SIGNER,
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ nestedTransaction: childEnvelope, workspaceNote }),
      )
    })

    it('proposes the off-chain signed parent tx of an EOA owner with the Workspace note', async () => {
      jest.spyOn(wallets, 'isSmartContractWallet').mockResolvedValue(false)
      const workspaceNote = workspaceNoteProposalBuilder().build()
      const approvedHash = deriveEnvelopeSafeTxHash(childEnvelope)
      const data = concat([APPROVE_HASH_SELECTOR, approvedHash, encodeNestedTxPayload([childEnvelope])])

      await withChildWorkspaceNote(approvedHash, workspaceNote, () => sendTransaction(data))

      expect(proposedNote()).toEqual(workspaceNote)
    })

    it('does not send the note with an approveHash without envelope, as the child was proposed with it', async () => {
      const approvedHash = keccak256('0x01')

      await withChildWorkspaceNote(approvedHash, workspaceNoteProposalBuilder().build(), () =>
        sendTransaction(concat([APPROVE_HASH_SELECTOR, approvedHash])),
      )

      expect(proposedNote()).toBeUndefined()
    })

    it('does not send the note of a different child tx', async () => {
      const data = concat([
        APPROVE_HASH_SELECTOR,
        deriveEnvelopeSafeTxHash(childEnvelope),
        encodeNestedTxPayload([childEnvelope]),
      ])

      await withChildWorkspaceNote(keccak256('0x02'), workspaceNoteProposalBuilder().build(), () =>
        sendTransaction(data),
      )

      expect(proposedNote()).toBeUndefined()
    })
  })

  it('only proposes the signed parent tx without executing it, even at threshold 1', async () => {
    const proposeTxMock = jest.requireMock('@/services/tx/proposeTransaction').default as jest.Mock
    const signedTx = { data: { nonce: 1 } } as SafeTransaction
    jest.spyOn(wallets, 'isSmartContractWallet').mockResolvedValue(false)
    jest.spyOn(txSenderSdk, 'tryOffChainTxSigning').mockResolvedValue(signedTx)

    const nestedWallet = getNestedWallet(
      actualWallet,
      { ...safeInfo, threshold: 1 },
      {} as JsonRpcProvider,
      {} as NextRouter,
      { chosenNonce: chosenNonceOf(), isZkChain: false },
    )
    const result = await nestedWallet.provider?.request({
      method: 'eth_sendTransaction',
      params: [{ from: PARENT_SAFE, to: CHILD_SAFE, value: '0x0', data: '0xdeadbeef' }],
    })

    expect(proposeTxMock).toHaveBeenCalledWith(safeInfo.chainId, PARENT_SAFE, SIGNER, signedTx, keccak256('0x01'), {
      nestedTransaction: undefined,
      declared: undefined,
    })
    expect(mockConnectedSdk.executeTransaction).not.toHaveBeenCalled()
    expect(result).toBe(keccak256('0x01'))
  })
})
