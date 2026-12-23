import { fireEvent, render, screen } from '@testing-library/react'
import usePortfolioSummaries from '@/features/portfolio/public/hooks/usePortfolioSummaries'
import { safeItemBuilder } from '@/tests/builders/safeItem'
import { formatCurrencyPrecise } from '@safe-global/utils/utils/formatNumber'
import AggregatedBalance from '../AggregatedBalances'

jest.mock('@/hooks/useCurrency')

jest.mock('next/router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), pathname: '/spaces', query: {} }),
}))
jest.mock('@/store', () => ({ useAppSelector: () => 'USD' }))
jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => ({ configs: [] }),
  useChain: () => undefined,
}))
jest.mock('@/features/portfolio/public/hooks/usePortfolioSummaries', () => ({ __esModule: true, default: jest.fn() }))
jest.mock('@/hooks/safe-apps/useTxBuilderApp', () => ({ useTxBuilderApp: () => ({ link: {} }) }))
jest.mock('@/hooks/useUrlSpaceId', () => ({ useUrlSpaceId: () => undefined, withSpaceId: (query: object) => query }))
jest.mock('@/components/tx-flow', () => ({
  TxModalContext: jest.requireActual('react').createContext({ setTxFlow: jest.fn() }),
}))
jest.mock('@/components/tx-flow/flows/TokenTransferFlow', () => ({ TokenTransferFlow: () => null }))
jest.mock('@/components/common/QrCodeButton/QrModal', () => () => null)
jest.mock('@/features/actions-tray/public/components/ActionsTray', () => () => null)

const mockSummaries = usePortfolioSummaries as jest.Mock

const summariesOf = (totals: Array<{ chainId: string; address: string; fiatTotal: string }>, state = {}) => ({
  getSummary: (chainId: string, address: string) =>
    totals.find((total) => total.chainId === chainId && total.address === address),
  isLoading: false,
  isError: false,
  refetch: jest.fn(),
  ...state,
})

const expectPlaceholder = () => {
  expect(screen.queryByTestId('space-dashboard-total-value')).not.toBeInTheDocument()
  expect(document.querySelector('[data-slot="skeleton"]')).toBeInTheDocument()
}

describe('AggregatedBalance', () => {
  const safes = [safeItemBuilder().build(), safeItemBuilder().build()]

  beforeEach(() => {
    jest.clearAllMocks()
    mockSummaries.mockReturnValue(summariesOf([]))
  })

  it('shows a placeholder, not $0.00, while the Workspace Safes load', () => {
    render(<AggregatedBalance safeItems={[]} safesLoading />)

    expectPlaceholder()
  })

  it('shows a placeholder, not $0.00, while the summaries load', () => {
    mockSummaries.mockReturnValue(summariesOf([], { isLoading: true }))

    render(<AggregatedBalance safeItems={safes} />)

    expectPlaceholder()
  })

  it('shows the total of the summaries', () => {
    mockSummaries.mockReturnValue(
      summariesOf([
        { ...safes[0], fiatTotal: '10' },
        { ...safes[1], fiatTotal: '5.5' },
      ]),
    )

    render(<AggregatedBalance safeItems={safes} />)

    expect(screen.getByTestId('space-dashboard-total-value').textContent).toBe(formatCurrencyPrecise(15.5, 'USD'))
  })

  it('shows an error with a retry, not a total, when the summaries request fails', () => {
    const summaries = summariesOf([{ ...safes[0], fiatTotal: '10' }], { isError: true })
    mockSummaries.mockReturnValue(summaries)

    render(<AggregatedBalance safeItems={safes} />)

    expect(screen.getByText('Failed to load the total balance')).toBeInTheDocument()
    expect(screen.queryByTestId('space-dashboard-total-value')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(summaries.refetch).toHaveBeenCalled()
  })

  it('shows $0.00 for a Workspace with no Safes', () => {
    render(<AggregatedBalance safeItems={[]} />)

    expect(screen.getByTestId('space-dashboard-total-value').textContent).toBe(formatCurrencyPrecise(0, 'USD'))
  })
})
