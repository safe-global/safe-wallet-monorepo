import { useMemo } from 'react'
import { useVisibleBalances } from '@/hooks/useVisibleBalances'
import useSafePortfolioSummary from '@/features/portfolio/public/hooks/useSafePortfolioSummary'

/** The current Safe's total: its CGW summary, or its balances while it is counterfactual (CGW can't serve it then). */
const useSafeTotalBalance = () => {
  const { balances, loaded: balancesLoaded } = useVisibleBalances()
  const { isEnabled, summary, isLoading, isError, refetch } = useSafePortfolioSummary()

  return useMemo(() => {
    const hasNoTokens = balancesLoaded && !balances.items.some((item) => item.balance !== '0')

    if (!isEnabled) {
      return { fiatTotal: balances.fiatTotal, noAssets: hasNoTokens, isSummaryEnabled: false, isError: false, refetch }
    }
    if (summary) {
      // A zero summary alone isn't empty: tokens without a price, below dust or untrusted still count as assets
      const noAssets = Number(summary.fiatTotal) === 0 && hasNoTokens
      return { fiatTotal: summary.fiatTotal, noAssets, isSummaryEnabled: true, isError: false, refetch }
    }
    // A finished request without this Safe's summary is an error too, so the total never stays a skeleton
    return { fiatTotal: undefined, noAssets: false, isSummaryEnabled: true, isError: isError || !isLoading, refetch }
  }, [isEnabled, summary, isLoading, isError, refetch, balances.items, balances.fiatTotal, balancesLoaded])
}

export default useSafeTotalBalance
