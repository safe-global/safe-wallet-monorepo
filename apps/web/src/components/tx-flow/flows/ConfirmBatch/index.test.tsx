import type { MockedFunction } from 'vitest'
import type { ComponentType } from 'react'
import { faker } from '@faker-js/faker'
import { OperationType } from '@safe-global/types-kit'
import { act, fakerChecksummedAddress, render, waitFor } from '@/tests/test-utils'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKCreating } from '@/tests/mocks/safeSDK'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { safeTxContextBuilder } from '@/tests/builders/safeTxContext'
import { TxModalContext } from '@/components/tx-flow'
import { useDraftBatch } from '@/features/batching/public/hooks/useDraftBatch'
import type { DraftBatchItem } from '@/features/batching/public/store/batchSlice'
import type { ReviewTransactionProps } from '@/components/tx/ReviewTransactionV2'
import ConfirmBatchFlow from '.'

vi.mock('@/features/batching/public/hooks/useDraftBatch', async () => ({
  ...(await vi.importActual('@/features/batching/public/hooks/useDraftBatch')),
  useDraftBatch: vi.fn(),
}))
vi.mock('@/components/tx/ReviewTransactionV2', () => ({ default: () => null }))
vi.mock('../../TxFlow', () => ({
  TxFlow: ({ ReviewTransactionComponent }: { ReviewTransactionComponent: ComponentType<ReviewTransactionProps> }) => (
    <ReviewTransactionComponent onSubmit={() => {}} />
  ),
}))

const mockUseDraftBatch = useDraftBatch as MockedFunction<typeof useDraftBatch>

const draftBatchItem = (): DraftBatchItem => ({
  id: faker.string.uuid(),
  timestamp: faker.date.recent().getTime(),
  txData: {
    to: fakerChecksummedAddress(),
    value: faker.string.numeric(),
    data: faker.string.hexadecimal({ length: 8, casing: 'lower' }),
    operation: OperationType.Call,
  },
})

describe('ConfirmBatchFlow', () => {
  const setTxFlow = vi.fn()
  const safeTxContext = safeTxContextBuilder().build()

  const flow = () => (
    <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: vi.fn() }}>
      <SafeTxContext.Provider value={safeTxContext}>
        <ConfirmBatchFlow onSubmit={vi.fn()} />
      </SafeTxContext.Provider>
    </TxModalContext.Provider>
  )

  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => act(() => setSafeSDK(undefined)))

  it('keeps the flow open while the batch has transactions', () => {
    mockUseDraftBatch.mockReturnValue([draftBatchItem(), draftBatchItem()])

    render(flow())

    expect(setTxFlow).not.toHaveBeenCalled()
  })

  it('closes the flow when the batch becomes empty on the review step', () => {
    mockUseDraftBatch.mockReturnValue([draftBatchItem()])
    const { rerender } = render(flow())

    mockUseDraftBatch.mockReturnValue([])
    rerender(flow())

    expect(setTxFlow).toHaveBeenCalledWith(undefined)
  })

  it('builds the batch once the Safe SDK is ready when the review opens before it', async () => {
    mockUseDraftBatch.mockReturnValue([draftBatchItem(), draftBatchItem()])
    const batch = safeTxBuilder().build()

    render(flow())
    act(() => setSafeSDK(safeSDKCreating(batch)))

    await waitFor(() => expect(safeTxContext.setSafeTx).toHaveBeenCalledWith(batch))
    expect(safeTxContext.setSafeTxError).not.toHaveBeenCalled()
  })
})
