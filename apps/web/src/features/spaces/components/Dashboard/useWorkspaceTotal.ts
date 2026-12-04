import { useMemo } from 'react'
import type { SafeItem } from '@safe-global/views/hooks/safes/types'
import { useGetMultipleSafeOverviewsQuery } from '@/store/api/gateway'
import useChains from '@/hooks/useChains'
import usePortfolioSummaries from '@/features/portfolio/public/hooks/usePortfolioSummaries'
import { aggregateBalance } from './aggregateBalance'

/** The total balance of the Workspace's Safe accounts in `currency`, as its dashboard shows it. */
export const useWorkspaceTotal = (safeItems: SafeItem[], currency: string): { total: number; isLoading: boolean } => {
  const { configs } = useChains()
  // currentData, not data: data keeps the previous Safes' result while the new list loads, which summed to $0
  const { currentData: overviews, isFetching } = useGetMultipleSafeOverviewsQuery({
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
  }
}
