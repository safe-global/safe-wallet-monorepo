import type { ReactNode } from 'react'
import { act, fakerChecksummedAddress, render, waitFor } from '@/tests/test-utils'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKResolving } from '@/tests/mocks/safeSDK'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { safeTxContextBuilder } from '@/tests/builders/safeTxContext'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { ReviewRemoveOwner } from '../ReviewRemoveOwner'

jest.mock('@/components/tx/ReviewTransactionV2', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

describe('ReviewRemoveOwner', () => {
  afterEach(() => act(() => setSafeSDK(undefined)))

  it('builds the signer removal once the Safe SDK is ready when the review opens before it', async () => {
    const removal = safeTxBuilder().build()
    const context = safeTxContextBuilder().build()
    const params = { removedOwner: { address: fakerChecksummedAddress() }, threshold: 1 }

    render(
      <SafeTxContext.Provider value={context}>
        <ReviewRemoveOwner params={params} onSubmit={jest.fn()} />
      </SafeTxContext.Provider>,
    )
    act(() => setSafeSDK(safeSDKResolving('createRemoveOwnerTx', removal)))

    await waitFor(() => expect(context.setSafeTx).toHaveBeenCalledWith(removal))
    expect(context.setSafeTxError).not.toHaveBeenCalled()
  })
})
