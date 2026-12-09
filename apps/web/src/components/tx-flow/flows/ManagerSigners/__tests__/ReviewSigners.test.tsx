import { faker } from '@faker-js/faker'
import { act, render, waitFor } from '@/tests/test-utils'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKCreating } from '@/tests/mocks/safeSDK'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { mockSafeInfo } from '@/tests/mocks/hooks'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { safeTxContextBuilder } from '@/tests/builders/safeTxContext'
import { TxFlowContext, initialContext, type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'
import type { ManageSignersForm } from '..'
import { ReviewSigners } from '../ReviewSigners'

jest.mock('@/hooks/useSafeInfo')
jest.mock('@/components/tx/ReviewTransactionV2', () => ({ __esModule: true, default: () => null }))

const buildContext = () => safeTxContextBuilder().build()

const renderReview = (context: SafeTxContextParams, data: ManageSignersForm) => {
  const txFlow: TxFlowContextType<ManageSignersForm> = { ...initialContext, data }
  render(
    <SafeTxContext.Provider value={context}>
      <TxFlowContext.Provider value={txFlow as TxFlowContextType}>
        <ReviewSigners onSubmit={jest.fn()} />
      </TxFlowContext.Provider>
    </SafeTxContext.Provider>,
  )
}

describe('ReviewSigners', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  afterEach(() => act(() => setSafeSDK(undefined)))

  it('builds the signer change once the Safe SDK is ready when the review opens before it', async () => {
    const owner = faker.finance.ethereumAddress()
    mockSafeInfo({ owners: [{ value: owner }], threshold: 1 })
    const signerChange = safeTxBuilder().build()
    const context = buildContext()

    renderReview(context, { threshold: 1, owners: [{ address: faker.finance.ethereumAddress(), name: '' }] })
    act(() => setSafeSDK(safeSDKCreating(signerChange)))

    await waitFor(() => expect(context.setSafeTx).toHaveBeenCalledWith(signerChange))
    expect(context.setSafeTxError).not.toHaveBeenCalled()
  })
})
