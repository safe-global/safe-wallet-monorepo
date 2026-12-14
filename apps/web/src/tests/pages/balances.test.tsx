import { faker } from '@faker-js/faker'
import { render, screen } from '@/tests/test-utils'
import BalancesPage from '@/pages/balances'
import { useVisibleBalances } from '@/hooks/useVisibleBalances'
import useSafeTotalBalance from '@/hooks/useSafeTotalBalance'
import { TOKEN_LISTS } from '@/store/settingsSlice'

jest.mock('@/hooks/useVisibleBalances', () => ({
  useVisibleBalances: jest.fn(),
}))

jest.mock('@/hooks/useSafeTotalBalance', () => ({
  __esModule: true,
  default: jest.fn(),
}))

jest.mock('@/components/balances/AssetsHeader', () => ({
  __esModule: true,
  default: () => <div data-testid="assets-header" />,
}))

jest.mock('@/components/balances/AssetsTable', () => ({
  __esModule: true,
  default: () => <div data-testid="assets-table" />,
}))

jest.mock('@/components/balances/TotalAssetValue', () => ({
  __esModule: true,
  default: ({ fiatTotal, tooltipTitle }: { fiatTotal?: string | number; tooltipTitle?: string }) => (
    <div data-testid="total-asset-value">
      <span data-testid="total-asset-value-amount">{fiatTotal}</span>
      {tooltipTitle}
    </div>
  ),
}))

jest.mock('@/components/balances/ManageTokensButton', () => ({
  __esModule: true,
  default: () => <button data-testid="manage-tokens-button">Manage tokens</button>,
}))

jest.mock('@/components/balances/CurrencySelect', () => ({
  __esModule: true,
  default: () => <button data-testid="currency-select">Currency</button>,
}))

jest.mock('@/services/local-storage/useLocalStorage', () => ({
  __esModule: true,
  default: () => [false, jest.fn()],
}))

jest.mock('@/features/no-fee-campaign/public/components/NoFeeCampaignBanner', () => ({
  __esModule: true,
  default: () => <div data-testid="no-fee-campaign-banner" />,
}))
jest.mock('@/features/no-fee-campaign/public/hooks/useIsNoFeeCampaignEnabled', () => ({
  useIsNoFeeCampaignEnabled: () => false,
}))

jest.mock('@/features/portfolio/public/components/PortfolioRefreshHint', () => ({
  __esModule: true,
  default: () => <div data-testid="portfolio-refresh-hint" />,
}))

jest.mock('@/features/stake/public/components/StakingPromoBanner', () => ({
  __esModule: true,
  default: () => <div data-testid="staking-promo-banner" />,
}))
jest.mock('@/features/stake/public/hooks/useIsStakingPromoBannerVisible', () => ({
  __esModule: true,
  default: () => false,
  STAKING_PROMO_BANNER_HIDE_KEY: 'hideStakingPromoBanner_v2',
}))

const DEFAULT_SETTINGS = {
  currency: 'usd',
  hiddenTokens: {},
  tokenList: TOKEN_LISTS.TRUSTED,
  shortName: { qr: true },
  theme: { darkMode: false },
  env: { tenderly: { url: '', accessToken: '' }, rpc: {} },
  signing: { onChainSigning: false, blindSigning: false },
  transactionExecution: true,
  curatedNestedSafes: {},
}

describe('Balances page', () => {
  beforeEach(() => {
    jest.mocked(useVisibleBalances).mockReturnValue({
      balances: {
        items: [],
        fiatTotal: '',
      },
      loaded: true,
      loading: false,
      error: undefined,
    })
    jest
      .mocked(useSafeTotalBalance)
      .mockReturnValue({ fiatTotal: '', noAssets: true, isSummaryEnabled: false, isError: false, refetch: jest.fn() })
  })

  it('keeps token management controls visible when assets fail to load', () => {
    jest.mocked(useVisibleBalances).mockReturnValue({
      balances: {
        items: [],
        fiatTotal: '',
      },
      loaded: true,
      loading: false,
      error: 'There was an error loading balances',
    })

    render(<BalancesPage />)

    expect(screen.getByTestId('manage-tokens-button')).toBeInTheDocument()
    expect(screen.getByTestId('currency-select')).toBeInTheDocument()
    expect(screen.getByText('There was an error loading your assets')).toBeInTheDocument()
    expect(screen.queryByTestId('assets-table')).not.toBeInTheDocument()
  })

  const tooltipText = 'Total from this list only. Portfolio total includes positions and may use other token data.'

  const renderWithTokenList = (tokenList: TOKEN_LISTS | undefined) =>
    render(<BalancesPage />, {
      initialReduxState: { settings: { ...DEFAULT_SETTINGS, tokenList } } as never,
    })

  it('shows the total balance tooltip when all tokens are shown', () => {
    renderWithTokenList(TOKEN_LISTS.ALL)

    expect(screen.getByTestId('total-asset-value')).toHaveTextContent(tooltipText)
  })

  it('shows the total balance tooltip when the token list is unset', () => {
    renderWithTokenList(undefined)

    expect(screen.getByTestId('total-asset-value')).toHaveTextContent(tooltipText)
  })

  it('shows the total balance tooltip when only trusted tokens are shown (tooltip is informational and list-independent)', () => {
    renderWithTokenList(TOKEN_LISTS.TRUSTED)

    expect(screen.getByTestId('total-asset-value')).toHaveTextContent(tooltipText)
  })

  describe('total assets value', () => {
    const tokensFiatTotal = faker.finance.amount()
    const summaryTotal = faker.finance.amount()

    beforeEach(() => {
      jest.mocked(useVisibleBalances).mockReturnValue({
        balances: { items: [], fiatTotal: faker.finance.amount(), tokensFiatTotal },
        loaded: true,
        loading: false,
        error: undefined,
      })
    })

    it('shows the token list total of a counterfactual Safe', () => {
      jest.mocked(useSafeTotalBalance).mockReturnValue({
        fiatTotal: summaryTotal,
        noAssets: false,
        isSummaryEnabled: false,
        isError: false,
        refetch: jest.fn(),
      })

      render(<BalancesPage />)

      expect(screen.getByTestId('total-asset-value-amount')).toHaveTextContent(String(Number(tokensFiatTotal)))
    })

    it('shows the same total as Home, positions and hidden tokens included, for a deployed Safe', () => {
      jest.mocked(useSafeTotalBalance).mockReturnValue({
        fiatTotal: summaryTotal,
        noAssets: false,
        isSummaryEnabled: true,
        isError: false,
        refetch: jest.fn(),
      })

      render(<BalancesPage />)

      expect(screen.getByTestId('total-asset-value-amount')).toHaveTextContent(summaryTotal)
      expect(screen.getByTestId('total-asset-value')).toHaveTextContent(
        "Includes positions and tokens you've hidden. Same total as on Home.",
      )
    })

    it('shows an error with a retry, not a total, when the summaries request fails', () => {
      jest.mocked(useSafeTotalBalance).mockReturnValue({
        fiatTotal: undefined,
        noAssets: false,
        isSummaryEnabled: true,
        isError: true,
        refetch: jest.fn(),
      })

      render(<BalancesPage />)

      expect(screen.getByText('Failed to load the total balance')).toBeInTheDocument()
      expect(screen.queryByTestId('total-asset-value')).not.toBeInTheDocument()
    })
  })
})
