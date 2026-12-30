import { faker } from '@faker-js/faker'
import { renderHook } from '@/tests/test-utils'
import { useRefetchBalances } from '@/hooks/useRefetchBalances'
import useSafeInfo from '@/hooks/useSafeInfo'
import { PORTFOLIO_CACHE_TIME_MS } from '@/config/constants'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import usePortfolioRefetchOnTxHistory from '../usePortfolioRefetchOnTxHistory'

vi.mock('@/hooks/useRefetchBalances', () => ({ useRefetchBalances: vi.fn() }))
vi.mock('@/hooks/useSafeInfo', () => ({ default: vi.fn() }))

const refetch = vi.fn()
const refetchSummary = vi.fn()

const mockRefetchBalances = (shouldUsePortfolioEndpoint: boolean) =>
  vi.mocked(useRefetchBalances).mockReturnValue({
    refetch,
    refetchPositions: vi.fn(),
    refetchSummary,
    shouldUsePortfolioEndpoint,
    fulfilledTimeStamp: Date.now() - PORTFOLIO_CACHE_TIME_MS,
    isFetching: false,
  })

const renderWithTxHistoryTag = () => {
  const safe = extendedSafeInfoBuilder().build()
  const safeInfoWith = (txHistoryTag: string) => ({
    safe: { ...safe, txHistoryTag },
    safeAddress: safe.address.value,
    safeLoaded: true,
    safeLoading: false,
    safeError: undefined,
  })
  vi.mocked(useSafeInfo).mockReturnValue(safeInfoWith(faker.string.numeric(10)))
  const { rerender } = renderHook(() => usePortfolioRefetchOnTxHistory())
  return () => {
    vi.mocked(useSafeInfo).mockReturnValue(safeInfoWith(faker.string.numeric(10)))
    rerender()
  }
}

describe('usePortfolioRefetchOnTxHistory', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('refetches nothing on mount', () => {
    mockRefetchBalances(true)

    renderWithTxHistoryTag()

    expect(refetch).not.toHaveBeenCalled()
    expect(refetchSummary).not.toHaveBeenCalled()
  })

  it('refetches the portfolio, which refetches the summary, when the tx history changes', () => {
    mockRefetchBalances(true)
    const changeTxHistory = renderWithTxHistoryTag()

    changeTxHistory()

    expect(refetch).toHaveBeenCalledTimes(1)
    expect(refetchSummary).not.toHaveBeenCalled()
  })

  it('refetches the summary when the tx history changes on a chain without the portfolio endpoint', () => {
    mockRefetchBalances(false)
    const changeTxHistory = renderWithTxHistoryTag()

    changeTxHistory()

    expect(refetchSummary).toHaveBeenCalledTimes(1)
    expect(refetch).not.toHaveBeenCalled()
  })
})
