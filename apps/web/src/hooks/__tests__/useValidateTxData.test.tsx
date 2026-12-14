import type { ReactNode } from 'react'
import type Safe from '@safe-global/protocol-kit'
import type { SafeTransaction } from '@safe-global/types-kit'
import { faker } from '@faker-js/faker'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { createMockSafeTransaction } from '@/tests/transactions'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import * as safeCoreSDK from '@/hooks/coreSDK/safeCoreSDK'
import * as executionPreChecks from '@/services/tx/executionPreChecks'
import { FEE_COLLECTORS } from '@/features/fee-payment/public/constants'
import { EXEC_TRANSACTION_SELECTOR } from '@/services/tx/nestedTxEnvelope'
import { useValidateTxData } from '../useValidateTxData'

const SAFE_TX_HASH = `0x${'ab'.repeat(32)}`

const refundingTx = (refundReceiver: string): SafeTransaction => {
  const tx = createMockSafeTransaction({ to: faker.finance.ethereumAddress(), data: '0x' })
  tx.data.gasPrice = '1'
  tx.data.baseGas = '21000'
  tx.data.refundReceiver = refundReceiver
  return tx
}

const createWrapper = (safeTx?: SafeTransaction) => {
  const value: SafeTxContextParams = {
    safeTx,
    setSafeTx: () => {},
    setSafeMessage: () => {},
    setSafeMessageHash: () => {},
    setSafeTxError: () => {},
    setNonce: () => {},
    setNonceNeeded: () => {},
    setSafeTxGas: () => {},
    setTxOrigin: () => {},
    isReadOnly: false,
    setFeeGasToken: () => {},
  }
  return function Wrapper({ children }: { children: ReactNode }) {
    return <SafeTxContext.Provider value={value}>{children}</SafeTxContext.Provider>
  }
}

describe('useValidateTxData', () => {
  const safeTx = createMockSafeTransaction({ to: faker.finance.ethereumAddress(), data: '0x' })
  let validateTxSignaturesSpy: jest.SpyInstance

  beforeEach(() => {
    jest.resetAllMocks()

    jest.spyOn(safeCoreSDK, 'useSafeSDK').mockReturnValue({
      getTransactionHash: jest.fn().mockResolvedValue(SAFE_TX_HASH),
    } as unknown as Safe)

    validateTxSignaturesSpy = jest.spyOn(executionPreChecks, 'validateTxSignatures').mockReturnValue(undefined)
  })

  it('returns undefined while the SDK is not initialized', async () => {
    jest.spyOn(safeCoreSDK, 'useSafeSDK').mockReturnValue(undefined)

    const { result } = renderHook(() => useValidateTxData(), { wrapper: createWrapper(safeTx) })

    await waitFor(() => {
      expect(result.current).toEqual([undefined, undefined, false])
    })
    expect(validateTxSignaturesSpy).not.toHaveBeenCalled()
  })

  it('returns undefined when there is no safeTx in the context', async () => {
    const { result } = renderHook(() => useValidateTxData(), { wrapper: createWrapper(undefined) })

    await waitFor(() => {
      expect(result.current).toEqual([undefined, undefined, false])
    })
    expect(validateTxSignaturesSpy).not.toHaveBeenCalled()
  })

  it('returns an error message when the txId does not match the computed safeTxHash', async () => {
    const txId = `multisig_0x123_0x${'ff'.repeat(32)}`

    const { result } = renderHook(() => useValidateTxData(txId), { wrapper: createWrapper(safeTx) })

    await waitFor(() => {
      expect(result.current[0]).toBe('The transaction data does not match its safeTxHash')
      expect(result.current[2]).toBe(false)
    })
    expect(validateTxSignaturesSpy).not.toHaveBeenCalled()
  })

  it('validates signatures when the txId matches the computed safeTxHash', async () => {
    const txId = `multisig_0x123_${SAFE_TX_HASH}`

    const { result } = renderHook(() => useValidateTxData(txId), { wrapper: createWrapper(safeTx) })

    await waitFor(() => {
      expect(result.current).toEqual([undefined, undefined, false])
    })
    expect(validateTxSignaturesSpy).toHaveBeenCalledWith(safeTx, SAFE_TX_HASH)
  })

  it('returns the signature validation message when a signature does not verify', async () => {
    const badSignatureMessage = 'Could not verify your signature. Sign the transaction again.'
    validateTxSignaturesSpy.mockReturnValue(badSignatureMessage)

    const { result } = renderHook(() => useValidateTxData(), { wrapper: createWrapper(safeTx) })

    await waitFor(() => {
      expect(result.current[0]).toBe(badSignatureMessage)
      expect(result.current[2]).toBe(false)
    })
    expect(validateTxSignaturesSpy).toHaveBeenCalledWith(safeTx, SAFE_TX_HASH)
  })

  it('validates signatures without a txId', async () => {
    const { result } = renderHook(() => useValidateTxData(), { wrapper: createWrapper(safeTx) })

    await waitFor(() => {
      expect(result.current).toEqual([undefined, undefined, false])
    })
    expect(validateTxSignaturesSpy).toHaveBeenCalledWith(safeTx, SAFE_TX_HASH)
  })

  it('blocks a transaction that refunds gas to an address that is not a fee collector', async () => {
    const receiver = fakerChecksummedAddress()

    const { result } = renderHook(() => useValidateTxData(), { wrapper: createWrapper(refundingTx(receiver)) })

    await waitFor(() => {
      expect(result.current[0]).toBe(
        `This transaction pays a gas refund to ${receiver}. Only refunds to a Safe fee collector can be signed or executed. Reject this transaction or replace it with one without a refund.`,
      )
    })
    expect(validateTxSignaturesSpy).not.toHaveBeenCalled()
  })

  it('blocks a transaction that refunds gas to the zero address, which pays whoever executes it', async () => {
    const { result } = renderHook(() => useValidateTxData(), { wrapper: createWrapper(refundingTx(ZERO_ADDRESS)) })

    await waitFor(() => {
      expect(result.current[0]).toBe(
        'This transaction pays a gas refund to whoever executes it. Only refunds to a Safe fee collector can be signed or executed. Reject this transaction or replace it with one without a refund.',
      )
    })
  })

  it('blocks a refund to an unknown receiver before the SDK is initialized', async () => {
    jest.spyOn(safeCoreSDK, 'useSafeSDK').mockReturnValue(undefined)
    const receiver = fakerChecksummedAddress()

    const { result } = renderHook(() => useValidateTxData(), { wrapper: createWrapper(refundingTx(receiver)) })

    await waitFor(() => {
      expect(result.current[0]).toContain(`pays a gas refund to ${receiver}`)
    })
  })

  it('blocks a refund to an unknown receiver even when hashing the transaction fails', async () => {
    jest.spyOn(safeCoreSDK, 'useSafeSDK').mockReturnValue({
      getTransactionHash: jest.fn().mockRejectedValue(new Error(faker.lorem.sentence())),
    } as unknown as Safe)
    const receiver = fakerChecksummedAddress()

    const { result } = renderHook(() => useValidateTxData(), { wrapper: createWrapper(refundingTx(receiver)) })

    await waitFor(() => {
      expect(result.current[0]).toContain(`pays a gas refund to ${receiver}`)
    })
  })

  it('blocks a transaction that executes a nested Safe transaction whose refund cannot be read', async () => {
    const tx = createMockSafeTransaction({ to: faker.finance.ethereumAddress(), data: EXEC_TRANSACTION_SELECTOR })

    const { result } = renderHook(() => useValidateTxData(), { wrapper: createWrapper(tx) })

    await waitFor(() => {
      expect(result.current[0]).toBe(
        "This transaction executes a nested Safe transaction whose gas refund can't be read. Only refunds to a Safe fee collector can be signed or executed. Reject this transaction or replace it with one without a refund.",
      )
    })
    expect(validateTxSignaturesSpy).not.toHaveBeenCalled()
  })

  it('validates signatures when the gas refund goes to a fee collector', async () => {
    const tx = refundingTx(FEE_COLLECTORS[0])

    const { result } = renderHook(() => useValidateTxData(), { wrapper: createWrapper(tx) })

    await waitFor(() => {
      expect(result.current).toEqual([undefined, undefined, false])
    })
    expect(validateTxSignaturesSpy).toHaveBeenCalledWith(tx, SAFE_TX_HASH)
  })
})
