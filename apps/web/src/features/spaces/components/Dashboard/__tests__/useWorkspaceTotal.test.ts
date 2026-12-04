import { renderHook } from '@testing-library/react'
import { useGetMultipleSafeOverviewsQuery } from '@/store/api/gateway'
import usePortfolioSummaries from '@/features/portfolio/public/hooks/usePortfolioSummaries'
import { safeItemBuilder } from '@/tests/builders/safeItem'
import { useWorkspaceTotal } from '../useWorkspaceTotal'

jest.mock('@/store/api/gateway', () => ({ useGetMultipleSafeOverviewsQuery: jest.fn() }))
jest.mock('@/hooks/useChains', () => ({ __esModule: true, default: () => ({ configs: [] }) }))
jest.mock('@/features/portfolio/public/hooks/usePortfolioSummaries', () => ({ __esModule: true, default: jest.fn() }))

const mockOverviewsQuery = useGetMultipleSafeOverviewsQuery as jest.Mock
const mockSummaries = usePortfolioSummaries as jest.Mock

describe('useWorkspaceTotal', () => {
  const safes = [safeItemBuilder().build()]

  beforeEach(() => {
    jest.clearAllMocks()
    mockSummaries.mockReturnValue({ isEnabled: () => false, getSummary: () => undefined, isLoading: false })
  })

  it('totals the overviews and summaries fetched in the given currency', () => {
    mockOverviewsQuery.mockReturnValue({
      currentData: [{ chainId: safes[0].chainId, address: { value: safes[0].address }, fiatTotal: '42.5' }],
      isFetching: false,
    })

    const { result } = renderHook(() => useWorkspaceTotal(safes, 'eur'))

    expect(mockOverviewsQuery).toHaveBeenCalledWith({ safes, currency: 'eur' })
    expect(mockSummaries).toHaveBeenCalledWith(safes, 'eur')
    expect(result.current).toEqual({ total: 42.5, isLoading: false })
  })

  it('is loading while the portfolio summaries load', () => {
    mockOverviewsQuery.mockReturnValue({ currentData: [], isFetching: false })
    mockSummaries.mockReturnValue({ isEnabled: () => true, getSummary: () => undefined, isLoading: true })

    const { result } = renderHook(() => useWorkspaceTotal(safes, 'usd'))

    expect(result.current.isLoading).toBe(true)
  })
})
