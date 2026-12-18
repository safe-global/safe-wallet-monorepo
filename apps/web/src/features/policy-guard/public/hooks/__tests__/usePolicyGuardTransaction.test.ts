import { Interface } from 'ethers'
import { encodeMultiSendData } from '@safe-global/protocol-kit'
import { getMultiSendCallOnlyDeployment } from '@safe-global/safe-deployments'
import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'
import type { TransactionData } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { transactionDataBuilder } from '@/tests/builders/transactionDetails'
import { mockChainId, mockHasFeature, mockSafeInfo } from '@/tests/mocks/hooks'
import { fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import { getPolicyGuardAddress } from '../../services/policyEngineDeployments'
import { createFirstSetupTxs, createRequestConfigurationTx } from '../../services/policyGuardEncoders'
import { useIsPolicySetupTransaction, usePolicyGuardTransaction } from '../usePolicyGuardTransaction'

jest.mock('@/hooks/useChainId')
jest.mock('@/hooks/useChains')
jest.mock('@/hooks/useSafeInfo')

const CHAIN_ID = '11155111'
const ROOT = `0x${'ab'.repeat(32)}`
const SAFE = fakerChecksummedAddress()
const GUARD = getPolicyGuardAddress(CHAIN_ID) ?? ''
const MULTI_SEND_CALL_ONLY =
  getMultiSendCallOnlyDeployment({ version: '1.4.1', network: CHAIN_ID })?.networkAddresses[CHAIN_ID] ?? ''

const onSafeWithAllowlist = (isAllowlistEnabled: boolean): void => {
  mockChainId(CHAIN_ID)
  mockSafeInfo({ address: { value: SAFE }, chainId: CHAIN_ID })
  mockHasFeature(isAllowlistEnabled)
}

const batchOf = (calls: MetaTransactionData[]): MetaTransactionData => ({
  to: MULTI_SEND_CALL_ONLY,
  value: '0',
  data: new Interface(['function multiSend(bytes transactions)']).encodeFunctionData('multiSend', [
    encodeMultiSendData(calls.map((call) => ({ ...call, operation: OperationType.Call }))),
  ]),
  operation: OperationType.DelegateCall,
})

const servedAs = ({ to, value, data, operation = OperationType.Call }: MetaTransactionData): TransactionData =>
  transactionDataBuilder()
    .with({ to: { value: to }, hexData: data, operation, value })
    .build()

const firstSetup = createFirstSetupTxs({ safeAddress: SAFE, guardAddress: GUARD, configurations: [] })

describe('useIsPolicySetupTransaction', () => {
  it('returns true for a call that requests a configuration from a known guard of the chain', () => {
    onSafeWithAllowlist(true)

    const { result } = renderHook(() => useIsPolicySetupTransaction(createRequestConfigurationTx(GUARD, ROOT)))

    expect(result.current).toBe(true)
  })

  it('returns true for the batch that configures the guard and sets it on the Safe', () => {
    onSafeWithAllowlist(true)

    const { result } = renderHook(() => useIsPolicySetupTransaction(batchOf(firstSetup)))

    expect(result.current).toBe(true)
  })

  it('returns false for a batch that also calls another contract', () => {
    onSafeWithAllowlist(true)
    const transfer = { to: fakerChecksummedAddress(), value: '0', data: '0xa9059cbb' }

    const { result } = renderHook(() => useIsPolicySetupTransaction(batchOf([...firstSetup, transfer])))

    expect(result.current).toBe(false)
  })

  it('returns false for a call to the guard that sends value', () => {
    onSafeWithAllowlist(true)
    const call = { ...createRequestConfigurationTx(GUARD, ROOT), value: '1' }

    const { result } = renderHook(() => useIsPolicySetupTransaction(call))

    expect(result.current).toBe(false)
  })

  it('returns false for a call to a contract that is not a known guard', () => {
    onSafeWithAllowlist(true)
    const call = createRequestConfigurationTx(fakerChecksummedAddress(), ROOT)

    const { result } = renderHook(() => useIsPolicySetupTransaction(call))

    expect(result.current).toBe(false)
  })

  it('returns false for a call to a known guard while the chain has the allowlist flag off', () => {
    onSafeWithAllowlist(false)

    const { result } = renderHook(() => useIsPolicySetupTransaction(createRequestConfigurationTx(GUARD, ROOT)))

    expect(result.current).toBe(false)
  })

  it('returns false while there is no transaction', () => {
    onSafeWithAllowlist(true)

    const { result } = renderHook(() => useIsPolicySetupTransaction(undefined))

    expect(result.current).toBe(false)
  })
})

describe('usePolicyGuardTransaction', () => {
  it('returns the transaction CGW serves when it only sets a policy up', () => {
    onSafeWithAllowlist(true)
    const request = createRequestConfigurationTx(GUARD, ROOT)

    const { result } = renderHook(() => usePolicyGuardTransaction({ txData: servedAs(request) }))

    expect(result.current).toEqual({ to: GUARD, value: '0', data: request.data, operation: OperationType.Call })
  })

  it('returns nothing for a batch that also calls another contract', () => {
    onSafeWithAllowlist(true)
    const transfer = { to: fakerChecksummedAddress(), value: '0', data: '0xa9059cbb' }

    const { result } = renderHook(() =>
      usePolicyGuardTransaction({ txData: servedAs(batchOf([...firstSetup, transfer])) }),
    )

    expect(result.current).toBeUndefined()
  })

  it('returns nothing until the transaction loads', () => {
    onSafeWithAllowlist(true)

    const { result } = renderHook(() => usePolicyGuardTransaction(undefined))

    expect(result.current).toBeUndefined()
  })
})
