import { renderHook, fakerChecksummedAddress } from '@/tests/test-utils'
import { portfolioSummaryBuilder } from '@/tests/builders/portfolioSummary'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import useSafeInfo from '@/hooks/useSafeInfo'
import usePortfolioSummaries from '../usePortfolioSummaries'
import useSafePortfolioSummary from '../useSafePortfolioSummary'

vi.mock('@/hooks/useSafeInfo', () => ({
  default: vi.fn(),
}))
vi.mock('../usePortfolioSummaries', () => ({
  default: vi.fn(),
}))

const SAFE = fakerChecksummedAddress()
const SUMMARY = portfolioSummaryBuilder().with({ chainId: '1', address: SAFE }).build()

const mockSafe = (deployed: boolean) =>
  vi.mocked(useSafeInfo).mockReturnValue({
    safe: extendedSafeInfoBuilder()
      .with({ chainId: '1', deployed, address: { value: SAFE } })
      .build(),
    safeAddress: SAFE,
    safeLoaded: true,
    safeLoading: false,
    safeError: undefined,
  })

const mockSummaries = (enabled: boolean, isLoading = false) =>
  vi.mocked(usePortfolioSummaries).mockReturnValue({
    isEnabled: () => enabled,
    getSummary: () => SUMMARY,
    isLoading,
  })

describe('useSafePortfolioSummary', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSafe(true)
    mockSummaries(true)
  })

  it('requests the current Safe on the current chain', () => {
    renderHook(() => useSafePortfolioSummary())

    expect(usePortfolioSummaries).toHaveBeenCalledWith([{ chainId: '1', address: SAFE }])
  })

  it('returns the summary of a deployed Safe', () => {
    const { result } = renderHook(() => useSafePortfolioSummary())

    expect(result.current).toEqual({ isEnabled: true, summary: SUMMARY, isLoading: false })
  })

  it('returns nothing when the chain has no config', () => {
    mockSummaries(false, true)

    const { result } = renderHook(() => useSafePortfolioSummary())

    expect(result.current).toEqual({ isEnabled: false, summary: undefined, isLoading: false })
  })

  it('skips counterfactual Safes', () => {
    mockSafe(false)

    const { result } = renderHook(() => useSafePortfolioSummary())

    expect(usePortfolioSummaries).toHaveBeenCalledWith([])
    expect(result.current.isEnabled).toBe(false)
  })
})
