import { faker } from '@faker-js/faker'
import { render, screen } from '@/tests/test-utils'
import BalancesPage from '@/pages/balances'
import { useVisibleBalances } from '@/hooks/useVisibleBalances'
import useSafeTotalBalance from '@/hooks/useSafeTotalBalance'
import { TOKEN_LISTS } from '@/store/settingsSlice'

vi.mock('@/hooks/useVisibleBalances', () => ({
  useVisibleBalances: vi.fn(),
}))

vi.mock('@/hooks/useSafeTotalBalance', () => ({
  default: vi.fn(),
}))

vi.mock('@/components/balances/AssetsHeader', () => ({
  default: () => <div data-testid="assets-header" />,
}))

vi.mock('@/components/balances/AssetsTable', () => ({
  default: () => <div data-testid="assets-table" />,
}))

vi.mock('@/components/balances/TotalAssetValue', () => ({
  default: ({
    fiatTotal,
    title,
    tooltipTitle,
  }: {
    fiatTotal?: string | number
    title?: string
    tooltipTitle?: string
  }) => (
    <div data-testid="total-asset-value">
      <span data-testid="total-asset-value-title">{title}</span>
      <span data-testid="total-asset-value-amount">{fiatTotal}</span>
      {tooltipTitle}
    </div>
  ),
}))

vi.mock('@/components/balances/ManageTokensButton', () => ({
  default: () => <button data-testid="manage-tokens-button">Manage tokens</button>,
}))

vi.mock('@/components/balances/CurrencySelect', () => ({
  default: () => <button data-testid="currency-select">Currency</button>,
}))

vi.mock('@/services/local-storage/useLocalStorage', () => ({
  default: () => [false, vi.fn()],
}))

vi.mock('@/features/no-fee-campaign/public/components/NoFeeCampaignBanner', () => ({
  default: () => <div data-testid="no-fee-campaign-banner" />,
}))
vi.mock('@/features/no-fee-campaign/public/hooks/useIsNoFeeCampaignEnabled', () => ({
  useIsNoFeeCampaignEnabled: () => false,
}))

vi.mock('@/features/portfolio/public/components/PortfolioRefreshHint', () => ({
  default: () => <div data-testid="portfolio-refresh-hint" />,
}))

vi.mock('@/features/stake/public/components/StakingPromoBanner', () => ({
  default: () => <div data-testid="staking-promo-banner" />,
}))
vi.mock('@/features/stake/public/hooks/useIsStakingPromoBannerVisible', () => ({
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
    vi.mocked(useVisibleBalances).mockReturnValue({
      balances: {
        items: [],
        fiatTotal: '',
      },
      loaded: true,
      loading: false,
      error: undefined,
    })
  })

  it('keeps token management controls visible when assets fail to load', () => {
    vi.mocked(useVisibleBalances).mockReturnValue({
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

  it('hides the total tokens value when assets fail to load', () => {
    vi.mocked(useVisibleBalances).mockReturnValue({
      balances: { items: [], fiatTotal: '' },
      loaded: true,
      loading: false,
      error: 'There was an error loading balances',
    })

    render(<BalancesPage />)

    expect(screen.queryByTestId('total-asset-value')).not.toBeInTheDocument()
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

  describe('total tokens value', () => {
    const tokensFiatTotal = faker.finance.amount({ min: 1, max: 999 })
    const summaryTotal = faker.finance.amount({ min: 1000, max: 9999 })

    beforeEach(() => {
      vi.mocked(useSafeTotalBalance).mockReturnValue({ fiatTotal: summaryTotal, noAssets: false })
      vi.mocked(useVisibleBalances).mockReturnValue({
        balances: { items: [], fiatTotal: faker.finance.amount(), tokensFiatTotal },
        loaded: true,
        loading: false,
        error: undefined,
      })
    })

    it('shows the token list total, not the portfolio summary that includes positions', () => {
      render(<BalancesPage />)

      expect(screen.getByTestId('total-asset-value-title')).toHaveTextContent('Total tokens value')
      expect(screen.getByTestId('total-asset-value-amount')).toHaveTextContent(String(Number(tokensFiatTotal)))
    })
  })
})
