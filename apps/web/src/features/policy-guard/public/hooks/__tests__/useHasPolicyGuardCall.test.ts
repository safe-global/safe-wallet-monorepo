import { encodeMultiSendData } from '@safe-global/protocol-kit'
import { getMultiSendCallOnlyDeployment } from '@safe-global/safe-deployments'
import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'
import { Interface } from 'ethers'
import { mockChainId, mockHasFeature } from '@/tests/mocks/hooks'
import { fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import type { PolicyConfiguration } from '../../types'
import { getPolicyGuardAddress } from '../../services/policyEngineDeployments'
import { createFirstSetupTxs, createRequestConfigurationTx } from '../../services/policyGuardEncoders'
import { useHasPolicyGuardCall } from '../useHasPolicyGuardCall'

jest.mock('@/hooks/useChainId')
jest.mock('@/hooks/useChains')

const CHAIN_ID = '11155111'
const GUARD = getPolicyGuardAddress(CHAIN_ID) ?? ''
const MULTI_SEND_CALL_ONLY =
  getMultiSendCallOnlyDeployment({ version: '1.4.1', network: CHAIN_ID })?.networkAddresses[CHAIN_ID] ?? ''
const ROOT = `0x${'ab'.repeat(32)}`

const configurations: PolicyConfiguration[] = [
  {
    target: fakerChecksummedAddress(),
    selector: '0xa9059cbb',
    operation: 0,
    policy: fakerChecksummedAddress(),
    data: '0x',
  },
]

const batchOf = (calls: MetaTransactionData[]): MetaTransactionData => ({
  to: MULTI_SEND_CALL_ONLY,
  value: '0',
  data: new Interface(['function multiSend(bytes transactions)']).encodeFunctionData('multiSend', [
    encodeMultiSendData(calls.map((call) => ({ ...call, operation: OperationType.Call }))),
  ]),
  operation: OperationType.DelegateCall,
})

describe('useHasPolicyGuardCall', () => {
  beforeEach(() => {
    mockChainId(CHAIN_ID)
    mockHasFeature(true)
  })

  it('returns true for a direct call to a known guard', () => {
    const { result } = renderHook(() => useHasPolicyGuardCall(createRequestConfigurationTx(GUARD, ROOT)))

    expect(result.current).toBe(true)
  })

  it('returns true for a batch whose first call configures a known guard immediately', () => {
    const setup = createFirstSetupTxs({ safeAddress: fakerChecksummedAddress(), guardAddress: GUARD, configurations })

    const { result } = renderHook(() => useHasPolicyGuardCall(batchOf(setup)))

    expect(result.current).toBe(true)
  })

  it('returns false for a call to a contract that is not a known guard', () => {
    const call = createRequestConfigurationTx(fakerChecksummedAddress(), ROOT)

    const { result } = renderHook(() => useHasPolicyGuardCall(call))

    expect(result.current).toBe(false)
  })

  it('returns false for a call to a known guard while the chain has the allowlist flag off', () => {
    mockHasFeature(false)

    const { result } = renderHook(() => useHasPolicyGuardCall(createRequestConfigurationTx(GUARD, ROOT)))

    expect(result.current).toBe(false)
  })

  it('returns false while there is no transaction', () => {
    const { result } = renderHook(() => useHasPolicyGuardCall(undefined))

    expect(result.current).toBe(false)
  })
})
