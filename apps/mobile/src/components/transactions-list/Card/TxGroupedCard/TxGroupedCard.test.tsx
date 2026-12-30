import type * as ChainsModule from '@/src/store/chains'
import { render } from '@/src/tests/test-utils'
import { TxGroupedCard } from '.'
import { mockERC20Transfer, mockListItemByType, mockNFTTransfer, mockSwapTransfer } from '@/src/tests/mocks'
import { TransactionListItemType, TransactionStatus } from '@safe-global/store/gateway/types'
import type { TransactionItem } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'

vi.mock('@/src/store/chains', async () => {
  const actualModule = await vi.importActual<typeof ChainsModule>('@/src/store/chains') // Import the real module
  return {
    ...actualModule,
    selectChainById: vi.fn().mockImplementation(() => ({
      decimals: 8,
      logoUri: 'http://safe.com/logo.png',
      name: 'mocked currency',
      symbol: 'MCC',
    })),
  }
})

describe('TxGroupedCard', () => {
  it('should render the default markup', () => {
    const { getAllByTestId } = render(
      <TxGroupedCard
        transactions={[
          {
            ...mockListItemByType(TransactionListItemType.TRANSACTION),
            transaction: {
              id: 'id',
              timestamp: 123123,
              txStatus: TransactionStatus.SUCCESS,
              txInfo: mockERC20Transfer,
              txHash: '0x0000000',
            },
          } as TransactionItem,
          {
            ...mockListItemByType(TransactionListItemType.TRANSACTION),
            transaction: {
              id: 'id',
              timestamp: 123123,
              txStatus: TransactionStatus.SUCCESS,
              txInfo: mockNFTTransfer,
              txHash: '0x0000000',
            },
          } as TransactionItem,
        ]}
      />,
    )

    expect(getAllByTestId('tx-group-info')).toHaveLength(2)
  })

  it('should render a gropuped swap transaction', () => {
    const container = render(
      <TxGroupedCard
        transactions={[
          {
            type: 'TRANSACTION',
            transaction: {
              txInfo: mockSwapTransfer,
            },
            conflictType: 'None',
          } as TransactionItem,
        ]}
      />,
    )

    expect(container.getByText('Swap order settlement')).toBeTruthy()
  })
})
