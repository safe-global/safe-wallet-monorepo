import { renderHook, fakerChecksummedAddress } from '@/tests/test-utils'
import { portfolioSummaryBuilder } from '@/tests/builders/portfolioSummary'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import useSafeInfo from '@/hooks/useSafeInfo'
import usePortfolioSummaries from '../usePortfolioSummaries'
import useSafePortfolioSummary from '../useSafePortfolioSummary'

jest.mock('@/hooks/useSafeInfo', () => ({
  __esModule: true,
  default: jest.fn(),
}))
jest.mock('../usePortfolioSummaries', () => ({
  __esModule: true,
  default: jest.fn(),
}))

const SAFE = fakerChecksummedAddress()
const SUMMARY = portfolioSummaryBuilder().with({ chainId: '1', address: SAFE }).build()

const mockSafe = (deployed: boolean) =>
  jest.mocked(useSafeInfo).mockReturnValue({
    safe: extendedSafeInfoBuilder()
      .with({ chainId: '1', deployed, address: { value: SAFE } })
      .build(),
    safeAddress: SAFE,
    safeLoaded: true,
    safeLoading: false,
    safeError: undefined,
  })

const refetch = jest.fn()

const mockSummaries = ({ isLoading = false, isError = false } = {}) =>
  jest.mocked(usePortfolioSummaries).mockReturnValue({
    getSummary: () => SUMMARY,
    isLoading,
    isError,
    refetch,
  })

describe('useSafePortfolioSummary', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockSafe(true)
    mockSummaries()
  })

  it('requests the current Safe on the current chain', () => {
    renderHook(() => useSafePortfolioSummary())

    expect(usePortfolioSummaries).toHaveBeenCalledWith([{ chainId: '1', address: SAFE }])
  })

  it('returns the summary of a deployed Safe', () => {
    const { result } = renderHook(() => useSafePortfolioSummary())

    expect(result.current).toEqual({ isEnabled: true, summary: SUMMARY, isLoading: false, isError: false, refetch })
  })

  it('reports the error of the summaries request', () => {
    mockSummaries({ isError: true })

    const { result } = renderHook(() => useSafePortfolioSummary())

    expect(result.current.isError).toBe(true)
  })

  it('skips counterfactual Safes, with no loading or error state', () => {
    mockSafe(false)
    mockSummaries({ isLoading: true, isError: true })

    const { result } = renderHook(() => useSafePortfolioSummary())

    expect(usePortfolioSummaries).toHaveBeenCalledWith([])
    expect(result.current).toMatchObject({ isEnabled: false, summary: undefined, isLoading: false, isError: false })
  })
})
