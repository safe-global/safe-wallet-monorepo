import { useCallback, useMemo } from 'react'
import { usePositionsGetPositionsV1Query, type Protocol } from '@safe-global/store/gateway/AUTO_GENERATED/positions'
import { getPositionsEndpointConfig, transformAppBalancesToProtocols } from '@safe-global/utils/features/positions'
import type { PortfolioBalances } from '@safe-global/utils/hooks/portfolioBalances'
import useTotalBalances from '@safe-global/utils/hooks/useTotalBalances'
import { FEATURES, hasFeature } from '@safe-global/utils/utils/chains'
import { selectUndeployedSafes } from '@/features/counterfactual/public/store/undeployedSafesSlice'
import useChains, { useChain } from '@/hooks/useChains'
import { useAppSelector } from '@/store'
import { selectHiddenTokensPerChain, selectHideDust, selectTokenList, TOKEN_LISTS } from '@/store/settingsSlice'
import useCurrency from '@/hooks/useCurrency'
import { filterDustTokens, filterHiddenTokens } from '@/hooks/useVisibleBalances'
import { isTrustedTokenList } from '@/utils/tokenList'

export type SafeAssets = {
  /** Without the tokens hidden on the Safe's Assets page */
  balances?: PortfolioBalances
  /** Undefined where the chain has no positions */
  protocols?: Protocol[]
  isDeployed: boolean
  /** The chain is not in the chain configs, so its assets can't be read */
  isUnsupported: boolean
  isLoading: boolean
  isFetching: boolean
  error?: unknown
  /** The positions, or the portfolio holding them, failed while the tokens loaded */
  positionsError?: unknown
  refetch: () => void
}

/**
 * The tokens and positions of one Safe on one chain, read with the same args as the Safe's own Assets
 * and Positions pages so both share the cache. Not polled: a Space can hold many Safes.
 */
const useSafeAssets = ({ chainId, address, skip = false }: { chainId: string; address: string; skip?: boolean }) => {
  const chain = useChain(chainId)
  const { loading: isLoadingChains } = useChains()
  const isUnsupported = !chain && isLoadingChains === false
  const currency = useCurrency()
  const tokenList = useAppSelector(selectTokenList)
  const isDeployed = useAppSelector((state) => !selectUndeployedSafes(state)[chainId]?.[address])
  const hiddenTokens = useAppSelector((state) => selectHiddenTokensPerChain(state, chainId))
  const hideDust = useAppSelector(selectHideDust)

  const hasPortfolioFeature = chain ? hasFeature(chain, FEATURES.PORTFOLIO_ENDPOINT) : false
  const { shouldUsePortfolioEndpoint, shouldUsePositionsEndpoint } = getPositionsEndpointConfig(
    chain ? hasFeature(chain, FEATURES.POSITIONS) : undefined,
    hasPortfolioFeature,
  )
  const isBlocked = skip || !isDeployed || isUnsupported
  // Nothing is read until the currency is known, so no request goes out in the wrong one
  const shouldSkip = isBlocked || !currency

  const totals = useTotalBalances({
    safeAddress: address,
    chainId,
    currency: currency ?? '',
    trusted: chain ? isTrustedTokenList(chain, tokenList) : undefined,
    hasPortfolioFeature,
    isAllTokensSelected: tokenList === TOKEN_LISTS.ALL,
    isDeployed,
    skip: shouldSkip,
  })

  const positionsQuery = usePositionsGetPositionsV1Query(
    { chainId, safeAddress: address, fiatCode: currency ?? '' },
    { skip: shouldSkip || !shouldUsePositionsEndpoint },
  )

  const balances = useMemo(
    () =>
      totals.data && {
        ...totals.data,
        items: filterDustTokens(filterHiddenTokens(totals.data.items, hiddenTokens), hideDust),
      },
    [totals.data, hiddenTokens, hideDust],
  )

  const { refetch: refetchTotals } = totals
  const { refetch: refetchPositions } = positionsQuery
  const refetch = useCallback(() => {
    refetchTotals()
    if (shouldUsePositionsEndpoint) {
      refetchPositions()
    }
  }, [refetchTotals, refetchPositions, shouldUsePositionsEndpoint])

  return useMemo<SafeAssets>(() => {
    const portfolioProtocols =
      totals.data && !totals.portfolioError ? (transformAppBalancesToProtocols(totals.data.positions) ?? []) : undefined
    const endpointProtocols = shouldUsePositionsEndpoint ? positionsQuery.currentData : undefined
    const portfolioPositionsError = shouldUsePortfolioEndpoint ? totals.portfolioError : undefined

    return {
      balances,
      protocols: shouldUsePortfolioEndpoint ? portfolioProtocols : endpointProtocols,
      isDeployed,
      isUnsupported,
      isLoading:
        !isBlocked && (!currency || totals.loading || (shouldUsePositionsEndpoint && positionsQuery.isLoading)),
      isFetching: totals.isFetching || positionsQuery.isFetching,
      error: totals.error,
      positionsError: shouldUsePositionsEndpoint ? positionsQuery.error : portfolioPositionsError,
      refetch,
    }
  }, [
    totals.data,
    balances,
    totals.loading,
    totals.error,
    totals.portfolioError,
    totals.isFetching,
    positionsQuery.isFetching,
    positionsQuery.currentData,
    positionsQuery.isLoading,
    positionsQuery.error,
    shouldUsePortfolioEndpoint,
    shouldUsePositionsEndpoint,
    isBlocked,
    currency,
    isDeployed,
    isUnsupported,
    refetch,
  ])
}

export default useSafeAssets
