import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { createRequestConfigurationTx } from '@/features/policy-guard/public/services/policyGuardEncoders'
import { transactionDataBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { mockChainId, mockHasFeature } from '@/tests/mocks/hooks'
import { fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import { usePolicyGuardTransaction } from '../hooks/usePolicyGuardTransaction'

jest.mock('@/hooks/useChainId')
jest.mock('@/hooks/useChains')

const CHAIN_ID = '11155111'
const ROOT = `0x${'ab'.repeat(32)}`

const detailsOfRequestTo = (contract: string): TransactionDetails => {
  const { to, data } = createRequestConfigurationTx(contract, ROOT)
  return transactionDetailsBuilder()
    .with({
      txData: transactionDataBuilder()
        .with({ to: { value: to }, hexData: data })
        .build(),
    })
    .build()
}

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
