import type { ReactNode } from 'react'
import type { JsonRpcProvider } from 'ethers'
import { faker } from '@faker-js/faker'
import { act, advanceClock, render, waitFor } from '@/tests/test-utils'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKCreating } from '@/tests/mocks/safeSDK'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { safeTxContextBuilder } from '@/tests/builders/safeTxContext'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { RecoveryQueueItem } from '../../../public/types'
import CancelRecoveryReview from '../index'

const mockProvider = {} as JsonRpcProvider
jest.mock('@/hooks/wallets/web3ReadOnly', () => ({
  __esModule: true,
  useWeb3ReadOnly: () => mockProvider,
}))
jest.mock('../../../public/services/transaction', () => ({
  getRecoverySkipTransaction: () => Promise.resolve({ to: faker.finance.ethereumAddress(), value: '0', data: '0x' }),
}))
jest.mock('@/components/tx/ReviewTransactionV2', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

const recovery = { isMalicious: false } as RecoveryQueueItem

describe('CancelRecoveryReview', () => {
  afterEach(() => act(() => setSafeSDK(undefined)))

  it('builds the recovery cancellation once the Safe SDK is ready when the review opens before it', async () => {
    const cancellation = safeTxBuilder().build()
    const context = safeTxContextBuilder().build()

    render(
      <SafeTxContext.Provider value={context}>
        <CancelRecoveryReview recovery={recovery} onSubmit={jest.fn()} />
      </SafeTxContext.Provider>,
    )
    await advanceClock(1000)
    act(() => setSafeSDK(safeSDKCreating(cancellation)))

    await waitFor(() => expect(context.setSafeTx).toHaveBeenCalledWith(cancellation))
    expect(context.setSafeTxError).not.toHaveBeenCalled()
  })
})
