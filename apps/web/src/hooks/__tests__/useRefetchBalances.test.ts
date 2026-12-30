import { http, HttpResponse } from 'msw'
import { act, renderHook, waitFor } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { useRefetchBalances } from '@/hooks/useRefetchBalances'
import * as useChainId from '@/hooks/useChainId'
import * as useSafeInfo from '@/hooks/useSafeInfo'
import * as useChains from '@/hooks/useChains'
import * as useLoadBalances from '@/hooks/loadables/useLoadBalances'
import * as positionsQueries from '@safe-global/store/gateway/AUTO_GENERATED/positions'
import * as balancesQueries from '@safe-global/store/gateway/AUTO_GENERATED/balances'
import * as portfolioQueries from '@safe-global/store/gateway/AUTO_GENERATED/portfolios'
import * as store from '@/store'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { toBeHex } from 'ethers'
import { FEATURES } from '@safe-global/utils/utils/chains'

const SAFE_ADDRESS = toBeHex('0x1234', 20)
const CHAIN_ID = '5'

describe('useRefetchBalances', () => {
  const mockSafe = extendedSafeInfoBuilder()
    .with({
      address: { value: SAFE_ADDRESS },
      chainId: CHAIN_ID,
      deployed: true,
    })
    .build()

  const mockRefetch = vi.fn().mockResolvedValue({})

  beforeEach(() => {
    vi.clearAllMocks()

    vi.spyOn(useChainId, 'default').mockReturnValue(CHAIN_ID)

    vi.spyOn(useSafeInfo, 'default').mockReturnValue({
      safe: mockSafe,
      safeAddress: SAFE_ADDRESS,
      safeLoaded: true,
      safeLoading: false,
      safeError: undefined,
    })

    // Mock both PORTFOLIO_ENDPOINT (false) and POSITIONS (true) by default
    vi.spyOn(useChains, 'useHasFeature').mockImplementation((feature) => {
      if (feature === FEATURES.PORTFOLIO_ENDPOINT) {
        return false
      }
      if (feature === FEATURES.POSITIONS) {
        return true
      }
      return false
    })
    vi.spyOn(useLoadBalances, 'useTokenListSetting').mockReturnValue(true)

    vi.spyOn(store, 'useAppSelector').mockReturnValue('USD')

    vi.spyOn(portfolioQueries, 'usePortfolioGetPortfolioV1Query').mockReturnValue({
      refetch: mockRefetch,
    } as any)

    vi.spyOn(positionsQueries, 'usePositionsGetPositionsV1Query').mockReturnValue({
      refetch: mockRefetch,
    } as any)

    vi.spyOn(balancesQueries, 'useBalancesGetBalancesV1Query').mockReturnValue({
      refetch: mockRefetch,
    } as any)
  })

  describe('shouldUsePortfolioEndpoint', () => {
    it('should return false when portfolio feature is disabled', async () => {
      vi.spyOn(useChains, 'useHasFeature').mockReturnValue(false)

      const { result } = renderHook(() => useRefetchBalances())

      await waitFor(() => {
        expect(result.current.shouldUsePortfolioEndpoint).toBe(false)
      })
    })

    it('should return true when portfolio feature is enabled and positions are enabled', async () => {
      vi.spyOn(useChains, 'useHasFeature').mockImplementation((feature) => {
        if (feature === FEATURES.PORTFOLIO_ENDPOINT) {
          return true
        }
        if (feature === FEATURES.POSITIONS) {
          return true
        }
        return false
      })

      const { result } = renderHook(() => useRefetchBalances())

      await waitFor(() => {
        expect(result.current.shouldUsePortfolioEndpoint).toBe(true)
      })
    })

    it('should return false when positions feature is disabled', async () => {
      vi.spyOn(useChains, 'useHasFeature').mockImplementation((feature) => {
        if (feature === FEATURES.PORTFOLIO_ENDPOINT) {
          return true
        }
        if (feature === FEATURES.POSITIONS) {
          return false
        }
        return false
      })

      const { result } = renderHook(() => useRefetchBalances())

      await waitFor(() => {
        expect(result.current.shouldUsePortfolioEndpoint).toBe(false)
      })
    })
  })

  describe('refetch function', () => {
    it('should call portfolio refetch when portfolio endpoint is enabled', async () => {
      const portfolioRefetch = vi.fn().mockResolvedValue({})
      vi.spyOn(useChains, 'useHasFeature').mockReturnValue(true)
      vi.spyOn(portfolioQueries, 'usePortfolioGetPortfolioV1Query').mockReturnValue({
        refetch: portfolioRefetch,
      } as any)

      const { result } = renderHook(() => useRefetchBalances())

      await result.current.refetch()

      expect(portfolioRefetch).toHaveBeenCalled()
    })

    it('should call positions and balances refetch functions when portfolio endpoint is disabled', async () => {
      const positionsRefetch = vi.fn().mockResolvedValue({})
      const txServiceBalancesRefetch = vi.fn().mockResolvedValue({})

      vi.spyOn(useChains, 'useHasFeature').mockReturnValue(false)
      vi.spyOn(positionsQueries, 'usePositionsGetPositionsV1Query').mockReturnValue({
        refetch: positionsRefetch,
      } as any)
      vi.spyOn(balancesQueries, 'useBalancesGetBalancesV1Query').mockReturnValue({
        refetch: txServiceBalancesRefetch,
      } as any)

      const { result } = renderHook(() => useRefetchBalances())

      await result.current.refetch()

      expect(positionsRefetch).toHaveBeenCalled()
      expect(txServiceBalancesRefetch).toHaveBeenCalled()
    })
  })

  describe('refetchPositions function', () => {
    it('should call portfolio refetch when portfolio endpoint is enabled', async () => {
      const portfolioRefetch = vi.fn().mockResolvedValue({})
      vi.spyOn(useChains, 'useHasFeature').mockReturnValue(true)
      vi.spyOn(portfolioQueries, 'usePortfolioGetPortfolioV1Query').mockReturnValue({
        refetch: portfolioRefetch,
      } as any)

      const { result } = renderHook(() => useRefetchBalances())

      await result.current.refetchPositions()

      expect(portfolioRefetch).toHaveBeenCalled()
    })

    it('should only call positions refetch when portfolio endpoint is disabled', async () => {
      const positionsRefetch = vi.fn().mockResolvedValue({})
      const txServiceBalancesRefetch = vi.fn().mockResolvedValue({})

      vi.spyOn(useChains, 'useHasFeature').mockReturnValue(false)
      vi.spyOn(positionsQueries, 'usePositionsGetPositionsV1Query').mockReturnValue({
        refetch: positionsRefetch,
      } as any)
      vi.spyOn(balancesQueries, 'useBalancesGetBalancesV1Query').mockReturnValue({
        refetch: txServiceBalancesRefetch,
      } as any)

      const { result } = renderHook(() => useRefetchBalances())

      await result.current.refetchPositions()

      expect(positionsRefetch).toHaveBeenCalled()
      expect(txServiceBalancesRefetch).not.toHaveBeenCalled()
    })
  })

  describe('portfolio summaries', () => {
    const recordSummaryRequests = () => {
      const requests: Array<Record<string, string | null>> = []
      server.use(
        http.get(`${GATEWAY_URL}/v2/portfolio/summaries`, ({ request }) => {
          const params = new URL(request.url).searchParams
          requests.push({
            safes: params.get('safes'),
            currency: params.get('currency'),
            trusted: params.get('trusted'),
          })
          return HttpResponse.json([])
        }),
      )
      return requests
    }

    const mockFeatures = (enabled: FEATURES[]) =>
      vi.spyOn(useChains, 'useHasFeature').mockImplementation((feature) => enabled.includes(feature))

    it('refetches the current Safe summary once after refetching its portfolio', async () => {
      mockFeatures([FEATURES.PORTFOLIO_ENDPOINT, FEATURES.POSITIONS])
      const requests = recordSummaryRequests()
      const { result } = renderHook(() => useRefetchBalances())

      await act(() => result.current.refetch())

      expect(mockRefetch).toHaveBeenCalled()
      expect(requests).toEqual([{ safes: `${CHAIN_ID}:${SAFE_ADDRESS}`, currency: 'USD', trusted: 'true' }])
    })

    it('refetches the current Safe summary after its balances without the portfolio endpoint', async () => {
      mockFeatures([FEATURES.POSITIONS])
      const requests = recordSummaryRequests()
      const { result } = renderHook(() => useRefetchBalances())

      await act(() => result.current.refetch())

      expect(mockRefetch).toHaveBeenCalled()
      expect(requests).toEqual([{ safes: `${CHAIN_ID}:${SAFE_ADDRESS}`, currency: 'USD', trusted: 'true' }])
    })

    it('sends trusted=false when the user shows all tokens', async () => {
      mockFeatures([])
      vi.spyOn(useLoadBalances, 'useTokenListSetting').mockReturnValue(false)
      const requests = recordSummaryRequests()
      const { result } = renderHook(() => useRefetchBalances())

      await act(() => result.current.refetchSummary())

      expect(requests).toEqual([{ safes: `${CHAIN_ID}:${SAFE_ADDRESS}`, currency: 'USD', trusted: 'false' }])
    })

    it('does not refetch the summary of a Safe that is not deployed yet', async () => {
      mockFeatures([])
      vi.spyOn(useSafeInfo, 'default').mockReturnValue({
        safe: { ...mockSafe, deployed: false },
        safeAddress: SAFE_ADDRESS,
        safeLoaded: true,
        safeLoading: false,
        safeError: undefined,
      })
      const requests = recordSummaryRequests()
      const { result } = renderHook(() => useRefetchBalances())

      await act(() => result.current.refetch())

      expect(mockRefetch).toHaveBeenCalled()
      expect(requests).toEqual([])
    })
  })
})
