import { useMemo } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import type { SafeItem } from '@safe-global/views/hooks/safes/types'
import { useGetMultipleSafeOverviewsQuery } from '@/store/api/gateway'
import useChains from '@/hooks/useChains'
import usePortfolioSummaries from '@/features/portfolio/public/hooks/usePortfolioSummaries'
import { aggregateBalance } from './aggregateBalance'

// The query drops each Safe it cannot read, so no overview for any Safe is a failure, not a 0 balance
const hasFailed = (safeCount: number, overviews: unknown[] | undefined, isError: boolean): boolean =>
  (isError && !overviews) || (safeCount > 0 && overviews?.length === 0)

/** The Workspace total in `currency` as its dashboard shows it; loading while `currency` is unknown. */
export const useWorkspaceTotal = (
  safeItems: SafeItem[],
  currency: string | undefined,
): { total: number; isLoading: boolean; isError: boolean } => {
  const { configs } = useChains()
  // currentData, not data: data keeps the previous Safes' result while the new list loads, which summed to $0
  const {
    currentData: overviews,
    isFetching,
    isError,
  } = useGetMultipleSafeOverviewsQuery(currency ? { safes: safeItems, currency } : skipToken)
  const summaries = usePortfolioSummaries(safeItems, currency)
  const testnetChainIds = useMemo(
    () => new Set(configs.filter((config) => config.isTestnet).map((config) => config.chainId)),
    [configs],
  )

  return {
    total: aggregateBalance(safeItems, overviews, summaries, testnetChainIds),
    isLoading: !currency || (isFetching && !overviews) || summaries.isLoading,
    isError: hasFailed(safeItems.length, overviews, isError),
  }
}
