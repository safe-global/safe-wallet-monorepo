import type * as ReactModule from 'react'
import type { Mock } from 'vitest'
import { render, screen } from '@testing-library/react'
import { useGetMultipleSafeOverviewsQuery } from '@/store/api/gateway'
import usePortfolioSummaries from '@/features/portfolio/public/hooks/usePortfolioSummaries'
import { safeItemBuilder } from '@/tests/builders/safeItem'
import { formatCurrencyPrecise } from '@safe-global/utils/utils/formatNumber'
import AggregatedBalance from '../AggregatedBalances'

vi.mock('@/hooks/useCurrency')

vi.mock('next/router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), pathname: '/spaces', query: {} }),
}))
vi.mock('@/store', () => ({ useAppSelector: () => 'USD' }))
vi.mock('@/store/api/gateway', () => ({ useGetMultipleSafeOverviewsQuery: vi.fn() }))
vi.mock('@/hooks/useChains', () => ({
  default: () => ({ configs: [] }),
  useChain: () => undefined,
}))
vi.mock('@/features/portfolio/public/hooks/usePortfolioSummaries', () => ({ default: vi.fn() }))
vi.mock('@/hooks/safe-apps/useTxBuilderApp', () => ({ useTxBuilderApp: () => ({ link: {} }) }))
vi.mock('@/hooks/useUrlSpaceId', () => ({ useUrlSpaceId: () => undefined, withSpaceId: (query: object) => query }))
vi.mock('@/components/tx-flow', async () => ({
  TxModalContext: (await vi.importActual<typeof ReactModule>('react')).createContext({ setTxFlow: vi.fn() }),
}))
vi.mock('@/components/tx-flow/flows/TokenTransferFlow', () => ({ TokenTransferFlow: () => null }))
vi.mock('@/components/common/QrCodeButton/QrModal', () => ({ default: () => null }))
vi.mock('@/features/actions-tray/public/components/ActionsTray', () => ({ default: () => null }))

const mockOverviewsQuery = useGetMultipleSafeOverviewsQuery as Mock
const mockSummaries = usePortfolioSummaries as Mock

const overviewOf = (safe: { chainId: string; address: string }, fiatTotal: string) => ({
  chainId: safe.chainId,
  address: { value: safe.address },
  fiatTotal,
})

const expectPlaceholder = () => {
  expect(screen.queryByTestId('space-dashboard-total-value')).not.toBeInTheDocument()
  expect(document.querySelector('[data-slot="skeleton"]')).toBeInTheDocument()
}

describe('AggregatedBalance', () => {
  const safes = [safeItemBuilder().build(), safeItemBuilder().build()]

  beforeEach(() => {
    vi.clearAllMocks()
    mockSummaries.mockReturnValue({ isEnabled: () => false, getSummary: () => undefined, isLoading: false })
  })

  it('shows a placeholder, not $0.00, while the Workspace Safes load', () => {
    mockOverviewsQuery.mockReturnValue({ currentData: [], isFetching: false })

    render(<AggregatedBalance safeItems={[]} safesLoading />)

    expectPlaceholder()
  })

  it('shows a placeholder, not $0.00, while the overviews of a new Safe list load', () => {
    mockOverviewsQuery.mockReturnValue({ data: [], currentData: undefined, isFetching: true, isLoading: false })

    render(<AggregatedBalance safeItems={safes} />)

    expectPlaceholder()
  })

  it('shows the total once the overviews load', () => {
    mockOverviewsQuery.mockReturnValue({
      currentData: [overviewOf(safes[0], '10'), overviewOf(safes[1], '5.5')],
      isFetching: false,
    })

    render(<AggregatedBalance safeItems={safes} />)

    expect(screen.getByTestId('space-dashboard-total-value').textContent).toBe(formatCurrencyPrecise(15.5, 'USD'))
  })

  it('keeps the total on screen during a background refresh', () => {
    mockOverviewsQuery.mockReturnValue({ currentData: [overviewOf(safes[0], '10')], isFetching: true })

    render(<AggregatedBalance safeItems={safes} />)

    expect(screen.getByTestId('space-dashboard-total-value').textContent).toBe(formatCurrencyPrecise(10, 'USD'))
  })

  it('shows $0.00 for a Workspace with no Safes', () => {
    mockOverviewsQuery.mockReturnValue({ currentData: [], isFetching: false })

    render(<AggregatedBalance safeItems={[]} />)

    expect(screen.getByTestId('space-dashboard-total-value').textContent).toBe(formatCurrencyPrecise(0, 'USD'))
  })
})
