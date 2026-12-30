import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { render, screen, waitFor } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { formatCurrencyPrecise } from '@safe-global/utils/utils/formatNumber'
import useChains, { useChain, useCurrentChain, useHasFeature } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useVisibleBalances } from '@/hooks/useVisibleBalances'
import { balanceBuilder } from '@/tests/builders/balances'
import { chainBuilder } from '@/tests/builders/chains'
import { portfolioSummaryBuilder } from '@/tests/builders/portfolioSummary'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import Overview from './Overview'

vi.mock('@/hooks/useChains', () => ({
  default: vi.fn(),
  useChain: vi.fn(),
  useCurrentChain: vi.fn(),
  useHasFeature: vi.fn(),
}))
vi.mock('@/hooks/useSafeInfo', () => ({ default: vi.fn() }))
vi.mock('@/hooks/useVisibleBalances', () => ({ useVisibleBalances: vi.fn() }))
vi.mock('@/features/portfolio/public/components/PortfolioRefreshHint', () => ({
  default: () => null,
}))
vi.mock('@/features/actions-tray/public/components/ActionsTray', () => ({ default: () => null }))

const normalize = (text: string | null | undefined) => text?.replace(/\s/g, ' ')

const BALANCES_TOTAL = faker.finance.amount({ min: 1, max: 999 })
const SUMMARY_TOTAL = faker.finance.amount({ min: 1000, max: 9999 })

const setup = () => {
  const chain = chainBuilder().with({ features: [] }).build()
  const safe = extendedSafeInfoBuilder().with({ chainId: chain.chainId, deployed: true }).build()
  vi.mocked(useChains).mockReturnValue({ configs: [chain] })
  vi.mocked(useChain).mockReturnValue(chain)
  vi.mocked(useCurrentChain).mockReturnValue(chain)
  vi.mocked(useHasFeature).mockReturnValue(false)
  vi.mocked(useSafeInfo).mockReturnValue({
    safe,
    safeAddress: safe.address.value,
    safeLoaded: true,
    safeLoading: false,
    safeError: undefined,
  })
  vi.mocked(useVisibleBalances).mockReturnValue({
    balances: { fiatTotal: BALANCES_TOTAL, items: [balanceBuilder().build()] },
    loaded: true,
    loading: false,
    error: undefined,
  })
  server.use(
    http.get(`${GATEWAY_URL}/v2/portfolio/summaries`, () => {
      return HttpResponse.json([
        portfolioSummaryBuilder()
          .with({ chainId: chain.chainId, address: safe.address.value, fiatTotal: SUMMARY_TOTAL })
          .build(),
      ])
    }),
  )
}

describe('Overview', () => {
  it('shows the portfolio summary as the total balance', async () => {
    setup()

    const { container } = render(<Overview />)

    await waitFor(() =>
      expect(normalize(container.textContent)).toContain(normalize(formatCurrencyPrecise(SUMMARY_TOTAL, 'usd'))),
    )
    expect(screen.getByText('Total balance')).toBeInTheDocument()
  })
})
