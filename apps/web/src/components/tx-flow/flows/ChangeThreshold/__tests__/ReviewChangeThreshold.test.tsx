import type { ReactNode } from 'react'
import { act, render, waitFor } from '@/tests/test-utils'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKResolving } from '@/tests/mocks/safeSDK'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { safeTxContextBuilder } from '@/tests/builders/safeTxContext'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import ReviewChangeThreshold from '../ReviewChangeThreshold'

jest.mock('@/components/tx/ReviewTransactionV2', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

describe('ReviewChangeThreshold', () => {
  afterEach(() => act(() => setSafeSDK(undefined)))

  it('builds the threshold change once the Safe SDK is ready when the review opens before it', async () => {
    const thresholdChange = safeTxBuilder().build()
    const context = safeTxContextBuilder().build()

    render(
      <SafeTxContext.Provider value={context}>
        <ReviewChangeThreshold params={{ threshold: 2 }} onSubmit={jest.fn()} />
      </SafeTxContext.Provider>,
    )
    act(() => setSafeSDK(safeSDKResolving('createChangeThresholdTx', thresholdChange)))

    await waitFor(() => expect(context.setSafeTx).toHaveBeenCalledWith(thresholdChange))
    expect(context.setSafeTxError).not.toHaveBeenCalled()
  })
})
