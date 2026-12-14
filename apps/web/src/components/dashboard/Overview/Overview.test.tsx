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

jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: jest.fn(),
  useChain: jest.fn(),
  useCurrentChain: jest.fn(),
  useHasFeature: jest.fn(),
}))
jest.mock('@/hooks/useSafeInfo', () => ({ __esModule: true, default: jest.fn() }))
jest.mock('@/hooks/useVisibleBalances', () => ({ useVisibleBalances: jest.fn() }))
jest.mock('@/features/portfolio/public/components/PortfolioRefreshHint', () => ({
  __esModule: true,
  default: () => null,
}))
jest.mock('@/features/actions-tray/public/components/ActionsTray', () => ({ __esModule: true, default: () => null }))

const normalize = (text: string | null | undefined) => text?.replace(/\s/g, ' ')

const BALANCES_TOTAL = faker.finance.amount({ min: 1, max: 999 })
const SUMMARY_TOTAL = faker.finance.amount({ min: 1000, max: 9999 })

const setup = () => {
  const chain = chainBuilder().with({ features: [] }).build()
  const safe = extendedSafeInfoBuilder().with({ chainId: chain.chainId, deployed: true }).build()
  jest.mocked(useChains).mockReturnValue({ configs: [chain] })
  jest.mocked(useChain).mockReturnValue(chain)
  jest.mocked(useCurrentChain).mockReturnValue(chain)
  jest.mocked(useHasFeature).mockReturnValue(false)
  jest.mocked(useSafeInfo).mockReturnValue({
    safe,
    safeAddress: safe.address.value,
    safeLoaded: true,
    safeLoading: false,
    safeError: undefined,
  })
  jest.mocked(useVisibleBalances).mockReturnValue({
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

  it('shows an error, not the balances total, when the summaries request fails', async () => {
    setup()
    server.use(http.get(`${GATEWAY_URL}/v2/portfolio/summaries`, () => new HttpResponse(null, { status: 500 })))

    const { container } = render(<Overview />)

    expect(await screen.findByText('Failed to load the total balance')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    expect(normalize(container.textContent)).not.toContain(normalize(formatCurrencyPrecise(BALANCES_TOTAL, 'usd')))
  })
})
