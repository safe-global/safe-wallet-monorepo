import type { ReactNode } from 'react'
import type Safe from '@safe-global/protocol-kit'
import type { MetaTransactionData } from '@safe-global/types-kit'
import { act, render, waitFor } from '@/tests/test-utils'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import * as useChainId from '@/hooks/useChainId'
import * as useSafeInfo from '@/hooks/useSafeInfo'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKCreating } from '@/tests/mocks/safeSDK'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { safeTxContextBuilder } from '@/tests/builders/safeTxContext'
import { spendingLimitStateBuilder } from '@/tests/builders/spendingLimits'
import { getLatestSpendingLimitAddress } from '../../public/services/spendingLimitDeployments'
import { getSpendingLimitInterface } from '../../services/spendingLimitContracts'
import RemoveSpendingLimitReview from '.'

const SEPOLIA = '11155111'

jest.mock('@/components/tx/ReviewTransactionV2', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

const builtTx = safeTxBuilder().build()
const spendingLimitModule = getLatestSpendingLimitAddress(SEPOLIA)!

const givenSafeModules = (modules: string[]) => {
  const safe = extendedSafeInfoBuilder()
    .with({ chainId: SEPOLIA, modules: modules.map((value) => ({ value })) })
    .build()
  jest.spyOn(useSafeInfo, 'default').mockReturnValue({
    safe,
    safeAddress: safe.address.value,
    safeLoaded: true,
    safeLoading: false,
    safeError: undefined,
  })
}

const givenSafeSDK = (createTransaction: jest.Mock) => {
  act(() => setSafeSDK({ createTransaction } as unknown as Safe))
  return createTransaction
}

const decodeDeleteAllowance = ({ data }: MetaTransactionData) => {
  const [beneficiary, token] = getSpendingLimitInterface().decodeFunctionData('deleteAllowance', data)
  return { beneficiary, token }
}

const renderReview = () => {
  const context = safeTxContextBuilder().build()
  const limit = spendingLimitStateBuilder().build()
  render(
    <SafeTxContext.Provider value={context}>
      <RemoveSpendingLimitReview params={limit} onSubmit={jest.fn()} />
    </SafeTxContext.Provider>,
  )
  return { context, limit }
}

describe('RemoveSpendingLimitReview', () => {
  beforeEach(() => {
    jest.spyOn(useChainId, 'default').mockReturnValue(SEPOLIA)
  })

  afterEach(() => {
    act(() => setSafeSDK(undefined))
    jest.restoreAllMocks()
  })

  it('builds a deleteAllowance call for the beneficiary and token on the spending limit module', async () => {
    givenSafeModules([spendingLimitModule])
    const createTransaction = givenSafeSDK(jest.fn().mockResolvedValue(builtTx))

    const { context, limit } = renderReview()

    await waitFor(() => expect(context.setSafeTx).toHaveBeenCalledWith(builtTx))
    const [call] = createTransaction.mock.calls[0][0].transactions
    expect(call.to).toBe(spendingLimitModule)
    expect(call.value).toBe('0')
    expect(decodeDeleteAllowance(call)).toEqual({ beneficiary: limit.beneficiary, token: limit.token.address })
  })

  it('builds no transaction when the Safe has no modules', () => {
    givenSafeModules([])
    const createTransaction = givenSafeSDK(jest.fn().mockResolvedValue(builtTx))

    renderReview()

    expect(createTransaction).not.toHaveBeenCalled()
  })

  it('reports an error when the transaction cannot be built', async () => {
    givenSafeModules([spendingLimitModule])
    const error = new Error('Cannot build transaction')
    givenSafeSDK(jest.fn().mockRejectedValue(error))

    const { context } = renderReview()

    await waitFor(() => expect(context.setSafeTxError).toHaveBeenCalledWith(error))
  })

  it('builds the spending limit removal once the Safe SDK is ready when the review opens before it', async () => {
    givenSafeModules([spendingLimitModule])

    const { context } = renderReview()
    act(() => setSafeSDK(safeSDKCreating(builtTx)))

    await waitFor(() => expect(context.setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(context.setSafeTxError).not.toHaveBeenCalled()
  })
})
