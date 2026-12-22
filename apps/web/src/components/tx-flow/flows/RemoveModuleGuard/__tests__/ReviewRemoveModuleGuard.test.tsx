import type { ReactNode } from 'react'
import { act, fakerChecksummedAddress, render, waitFor } from '@/tests/test-utils'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKResolving } from '@/tests/mocks/safeSDK'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { safeTxContextBuilder } from '@/tests/builders/safeTxContext'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { ReviewRemoveModuleGuard } from '../ReviewRemoveModuleGuard'

jest.mock('@/components/tx/ReviewTransactionV2', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

describe('ReviewRemoveModuleGuard', () => {
  afterEach(() => act(() => setSafeSDK(undefined)))

  it('should, when the Safe SDK gets ready after the review opens, build the removal of the module guard', async () => {
    const removal = safeTxBuilder().build()
    const context = safeTxContextBuilder().build()

    render(
      <SafeTxContext.Provider value={context}>
        <ReviewRemoveModuleGuard params={{ address: fakerChecksummedAddress() }} onSubmit={jest.fn()} />
      </SafeTxContext.Provider>,
    )
    act(() => setSafeSDK(safeSDKResolving('createDisableModuleGuardTx', removal)))

    await waitFor(() => expect(context.setSafeTx).toHaveBeenCalledWith(removal))
    expect(context.setSafeTxError).not.toHaveBeenCalled()
  })
})
