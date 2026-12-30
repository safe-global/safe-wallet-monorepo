import type { MockedFunction } from 'vitest'
import type { ReactNode } from 'react'
import type Safe from '@safe-global/protocol-kit'
import type { SafeTransaction } from '@safe-global/types-kit'
import { faker } from '@faker-js/faker'
import { render, waitFor } from '@/tests/test-utils'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { createTx } from '@/services/tx/tx-sender/create'
import ReviewSafeAppsTx from './ReviewSafeAppsTx'

vi.mock('@/hooks/coreSDK/safeCoreSDK')
vi.mock('@/services/tx/tx-sender/create', async () => ({
  ...(await vi.importActual('@/services/tx/tx-sender/create')),
  createTx: vi.fn(),
  createMultiSendCallOnlyTx: vi.fn(),
}))
vi.mock('@/hooks/useHighlightHiddenTab', () => ({ default: vi.fn() }))
vi.mock('@/components/tx/ReviewTransactionV2', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

const mockUseSafeSDK = useSafeSDK as MockedFunction<typeof useSafeSDK>
const mockCreateTx = createTx as MockedFunction<typeof createTx>

const contextValue = (overrides: Partial<SafeTxContextParams>): SafeTxContextParams => ({
  setSafeTx: vi.fn(),
  setSafeMessage: vi.fn(),
  setSafeMessageHash: vi.fn(),
  setSafeTxError: vi.fn(),
  setNonce: vi.fn(),
  setNonceNeeded: vi.fn(),
  setSafeTxGas: vi.fn(),
  setTxOrigin: vi.fn(),
  isReadOnly: false,
  setFeeGasToken: vi.fn(),
  ...overrides,
})

describe('ReviewSafeAppsTx', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('waits for the Safe SDK before it creates the transaction', async () => {
    const safeTx = { data: {} } as SafeTransaction
    mockCreateTx.mockResolvedValue(safeTx)
    mockUseSafeSDK.mockReturnValue(undefined)
    const context = contextValue({})
    const safeAppsTx = {
      requestId: faker.string.uuid(),
      txs: [{ to: faker.finance.ethereumAddress(), value: '0', data: '0x' }],
    }
    const review = () => (
      <SafeTxContext.Provider value={context}>
        <ReviewSafeAppsTx safeAppsTx={safeAppsTx} onSubmit={vi.fn()} />
      </SafeTxContext.Provider>
    )

    const { rerender } = render(review())

    expect(mockCreateTx).not.toHaveBeenCalled()
    expect(context.setSafeTxError).not.toHaveBeenCalled()

    mockUseSafeSDK.mockReturnValue({} as Safe)
    rerender(review())

    await waitFor(() => expect(context.setSafeTx).toHaveBeenCalledWith(safeTx))
    expect(mockCreateTx).toHaveBeenCalledTimes(1)
  })
})
