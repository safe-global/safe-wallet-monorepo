import { useMemo } from 'react'
import type { SafeItem } from '@safe-global/views/hooks/safes/types'
import { useGetMultipleSafeOverviewsQuery } from '@/store/api/gateway'
import useChains from '@/hooks/useChains'
import usePortfolioSummaries from '@/features/portfolio/public/hooks/usePortfolioSummaries'
import { aggregateBalance } from './aggregateBalance'

/** The total balance of the Workspace's Safe accounts in `currency`, as its dashboard shows it. */
export const useWorkspaceTotal = (
  safeItems: SafeItem[],
  currency: string,
): { total: number; isLoading: boolean; isError: boolean } => {
  const { configs } = useChains()
  // currentData, not data: data keeps the previous Safes' result while the new list loads, which summed to $0
  const {
    currentData: overviews,
    isFetching,
    isError,
  } = useGetMultipleSafeOverviewsQuery({
    safes: safeItems,
    currency,
  })
  const summaries = usePortfolioSummaries(safeItems, currency)
  const testnetChainIds = useMemo(
    () => new Set(configs.filter((config) => config.isTestnet).map((config) => config.chainId)),
    [configs],
  )

  return {
    total: aggregateBalance(safeItems, overviews, summaries, testnetChainIds),
    isLoading: (isFetching && !overviews) || summaries.isLoading,
    // The query drops each Safe it cannot read, so no overview for any Safe is a failure, not a 0 balance
    isError: (isError && !overviews) || (safeItems.length > 0 && overviews?.length === 0),
  }
}
