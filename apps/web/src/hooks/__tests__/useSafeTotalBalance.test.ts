import { faker } from '@faker-js/faker'
import { renderHook } from '@/tests/test-utils'
import type { PortfolioSummary } from '@safe-global/store/gateway/AUTO_GENERATED/portfolios'
import { useVisibleBalances } from '@/hooks/useVisibleBalances'
import { balanceBuilder } from '@/tests/builders/balances'
import { portfolioSummaryBuilder } from '@/tests/builders/portfolioSummary'
import useSafePortfolioSummary from '@/features/portfolio/public/hooks/useSafePortfolioSummary'
import useSafeTotalBalance from '../useSafeTotalBalance'

jest.mock('@/hooks/useVisibleBalances', () => ({
  useVisibleBalances: jest.fn(),
}))
jest.mock('@/features/portfolio/public/hooks/useSafePortfolioSummary', () => ({
  __esModule: true,
  default: jest.fn(),
}))

const VISIBLE_TOTAL = faker.finance.amount()
const HELD = balanceBuilder().build()
const EMPTY = balanceBuilder().with({ balance: '0' }).build()

const mockBalances = (fiatTotal: string, items = [HELD], loaded = true) =>
  jest.mocked(useVisibleBalances).mockReturnValue({
    balances: { fiatTotal, items },
    loaded,
    loading: !loaded,
    error: undefined,
  })

const refetch = jest.fn()

const mockSummary = (state: {
  isEnabled: boolean
  summary?: Pick<PortfolioSummary, 'fiatTotal'>
  isLoading?: boolean
  isError?: boolean
}) =>
  jest.mocked(useSafePortfolioSummary).mockReturnValue({
    isEnabled: state.isEnabled,
    summary: state.summary && portfolioSummaryBuilder().with(state.summary).build(),
    isLoading: state.isLoading ?? false,
    isError: state.isError ?? false,
    refetch,
  })

describe('useSafeTotalBalance', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockBalances(VISIBLE_TOTAL)
    mockSummary({ isEnabled: false })
  })

  it('keeps the balances of a counterfactual Safe', () => {
    const { result } = renderHook(() => useSafeTotalBalance())

    expect(result.current).toEqual({
      fiatTotal: VISIBLE_TOTAL,
      noAssets: false,
      isSummaryEnabled: false,
      isError: false,
      refetch,
    })
  })

  it('reports no assets from the token balances of a counterfactual Safe', () => {
    mockBalances('0', [EMPTY])

    const { result } = renderHook(() => useSafeTotalBalance())

    expect(result.current.noAssets).toBe(true)
  })

  it('uses the summary total', () => {
    const fiatTotal = faker.finance.amount({ min: 1 })
    mockSummary({ isEnabled: true, summary: { fiatTotal } })

    const { result } = renderHook(() => useSafeTotalBalance())

    expect(result.current).toEqual({ fiatTotal, noAssets: false, isSummaryEnabled: true, isError: false, refetch })
  })

  it('does not report no assets for a Safe holding only DeFi positions', () => {
    mockBalances('0', [EMPTY])
    mockSummary({ isEnabled: true, summary: { fiatTotal: faker.finance.amount({ min: 1 }) } })

    const { result } = renderHook(() => useSafeTotalBalance())

    expect(result.current.noAssets).toBe(false)
  })

  it('does not report no assets for a Safe holding tokens the summary values at zero', () => {
    mockBalances('0', [HELD])
    mockSummary({ isEnabled: true, summary: { fiatTotal: '0' } })

    const { result } = renderHook(() => useSafeTotalBalance())

    expect(result.current.noAssets).toBe(false)
  })

  it('reports no assets when the summary total is zero and the Safe holds no tokens', () => {
    mockBalances('0', [EMPTY])
    mockSummary({ isEnabled: true, summary: { fiatTotal: '0' } })

    const { result } = renderHook(() => useSafeTotalBalance())

    expect(result.current.noAssets).toBe(true)
  })

  it('shows neither a total nor "Add funds" while the summary loads', () => {
    mockSummary({ isEnabled: true, isLoading: true })

    const { result } = renderHook(() => useSafeTotalBalance())

    expect(result.current).toEqual({
      fiatTotal: undefined,
      noAssets: false,
      isSummaryEnabled: true,
      isError: false,
      refetch,
    })
  })

  it('reports an error, not the balances total, when the summaries request fails', () => {
    mockSummary({ isEnabled: true, isError: true })

    const { result } = renderHook(() => useSafeTotalBalance())

    expect(result.current).toMatchObject({ fiatTotal: undefined, noAssets: false, isError: true })
  })

  it('reports an error, not the balances total, when the Safe is missing from the summaries', () => {
    mockSummary({ isEnabled: true })

    const { result } = renderHook(() => useSafeTotalBalance())

    expect(result.current).toMatchObject({ fiatTotal: undefined, noAssets: false, isError: true })
  })
})
