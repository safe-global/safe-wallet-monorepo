import type { ReactNode } from 'react'
import { act, fakerChecksummedAddress, render, waitFor } from '@/tests/test-utils'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKResolving } from '@/tests/mocks/safeSDK'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { safeTxContextBuilder } from '@/tests/builders/safeTxContext'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { ReviewRemoveGuard } from '../ReviewRemoveGuard'

jest.mock('@/components/tx/ReviewTransactionV2', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

describe('ReviewRemoveGuard', () => {
  afterEach(() => act(() => setSafeSDK(undefined)))

  it('builds the guard removal once the Safe SDK is ready when the review opens before it', async () => {
    const removal = safeTxBuilder().build()
    const context = safeTxContextBuilder().build()

    render(
      <SafeTxContext.Provider value={context}>
        <ReviewRemoveGuard params={{ address: fakerChecksummedAddress() }} onSubmit={jest.fn()} />
      </SafeTxContext.Provider>,
    )
    act(() => setSafeSDK(safeSDKResolving('createDisableGuardTx', removal)))

    await waitFor(() => expect(context.setSafeTx).toHaveBeenCalledWith(removal))
    expect(context.setSafeTxError).not.toHaveBeenCalled()
  })
})
