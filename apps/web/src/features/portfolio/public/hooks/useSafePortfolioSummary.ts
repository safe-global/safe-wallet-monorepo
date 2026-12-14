import { useMemo } from 'react'
import useSafeInfo from '@/hooks/useSafeInfo'
import usePortfolioSummaries from './usePortfolioSummaries'

/** The portfolio summary of the current Safe on the current chain; `isEnabled` is false for a counterfactual Safe. */
const useSafePortfolioSummary = () => {
  const { safe, safeAddress } = useSafeInfo()
  const { chainId, deployed } = safe

  // Counterfactual Safes are unknown to the Transaction Service, so CGW would drop them
  const safes = useMemo(
    () => (safeAddress && deployed ? [{ chainId, address: safeAddress }] : []),
    [chainId, safeAddress, deployed],
  )
  const { getSummary, isLoading, isError, refetch } = usePortfolioSummaries(safes)

  const enabled = safes.length > 0
  const summary = enabled ? getSummary(chainId, safeAddress) : undefined

  return useMemo(
    () => ({
      isEnabled: enabled,
      summary,
      isLoading: enabled && isLoading,
      isError: enabled && isError,
      refetch,
    }),
    [enabled, summary, isLoading, isError, refetch],
  )
}

export default useSafePortfolioSummary
