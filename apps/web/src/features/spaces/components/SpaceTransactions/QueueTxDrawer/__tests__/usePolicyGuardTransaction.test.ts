import { Interface } from 'ethers'
import { encodeMultiSendData } from '@safe-global/protocol-kit'
import { getMultiSendCallOnlyDeployment } from '@safe-global/safe-deployments'
import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import {
  createFirstSetupTxs,
  createRequestConfigurationTx,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { transactionDataBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { mockChainId, mockHasFeature } from '@/tests/mocks/hooks'
import { fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import { usePolicyGuardTransaction } from '../hooks/usePolicyGuardTransaction'

jest.mock('@/hooks/useChainId')
jest.mock('@/hooks/useChains')

const CHAIN_ID = '11155111'
const ROOT = `0x${'ab'.repeat(32)}`

const SAFE = fakerChecksummedAddress()
const GUARD = getPolicyGuardAddress(CHAIN_ID) ?? ''
const MULTI_SEND_CALL_ONLY =
  getMultiSendCallOnlyDeployment({ version: '1.4.1', network: CHAIN_ID })?.networkAddresses[CHAIN_ID] ?? ''

const detailsOf = (to: string, hexData: string, operation = OperationType.Call, value = '0'): TransactionDetails =>
  transactionDetailsBuilder()
    .with({
      safeAddress: SAFE,
      txData: transactionDataBuilder()
        .with({ to: { value: to }, hexData, operation, value })
        .build(),
    })
    .build()

const detailsOfRequestTo = (contract: string): TransactionDetails => {
  const { to, data } = createRequestConfigurationTx(contract, ROOT)
  return detailsOf(to, data)
}

const detailsOfBatch = (calls: MetaTransactionData[]): TransactionDetails =>
  detailsOf(
    MULTI_SEND_CALL_ONLY,
    new Interface(['function multiSend(bytes transactions)']).encodeFunctionData('multiSend', [
      encodeMultiSendData(calls.map((call) => ({ ...call, operation: OperationType.Call }))),
    ]),
    OperationType.DelegateCall,
  )

const firstSetup = createFirstSetupTxs({ safeAddress: SAFE, guardAddress: GUARD, configurations: [] })

describe('usePolicyGuardTransaction', () => {
  beforeEach(() => {
    mockChainId(CHAIN_ID)
    mockHasFeature(true)
  })

  it('returns the transaction when it calls a known guard of the chain', () => {
    const guard = getPolicyGuardAddress(CHAIN_ID) ?? ''
    const details = detailsOfRequestTo(guard)

    const { result } = renderHook(() => usePolicyGuardTransaction(details))

    expect(result.current).toEqual({ to: guard, value: '0', data: details.txData?.hexData, operation: 0 })
  })

  it('returns the batch that configures the guard and sets it on the Safe', () => {
    const details = detailsOfBatch(firstSetup)

    const { result } = renderHook(() => usePolicyGuardTransaction(details))

    expect(result.current?.data).toBe(details.txData?.hexData)
  })

  it('returns nothing when the batch also calls another contract, so the drawer keeps its Batch section', () => {
    const transfer = { to: fakerChecksummedAddress(), value: '0', data: '0xa9059cbb' }

    const { result } = renderHook(() => usePolicyGuardTransaction(detailsOfBatch([...firstSetup, transfer])))

    expect(result.current).toBeUndefined()
  })

  it('returns nothing when the call to the guard sends value', () => {
    const { to, data } = createRequestConfigurationTx(GUARD, ROOT)

    const { result } = renderHook(() => usePolicyGuardTransaction(detailsOf(to, data, OperationType.Call, '1')))

    expect(result.current).toBeUndefined()
  })

  it('returns nothing when the transaction calls any other contract', () => {
    const { result } = renderHook(() => usePolicyGuardTransaction(detailsOfRequestTo(fakerChecksummedAddress())))

    expect(result.current).toBeUndefined()
  })

  it('returns nothing when the chain has the allowlist off', () => {
    mockHasFeature(false)

    const { result } = renderHook(() =>
      usePolicyGuardTransaction(detailsOfRequestTo(getPolicyGuardAddress(CHAIN_ID) ?? '')),
    )

    expect(result.current).toBeUndefined()
  })

  it('returns nothing until the details load', () => {
    const { result } = renderHook(() => usePolicyGuardTransaction(undefined))

    expect(result.current).toBeUndefined()
  })
})
