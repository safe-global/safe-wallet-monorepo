import { useMemo } from 'react'
import type { SafeItem } from '@safe-global/views/hooks/safes/types'
import useChains from '@/hooks/useChains'
import usePortfolioSummaries from '@/features/portfolio/public/hooks/usePortfolioSummaries'
import { aggregateBalance } from './aggregateBalance'

/** The Workspace total in `currency` as its dashboard shows it; loading while `currency` is unknown. */
export const useWorkspaceTotal = (
  safeItems: SafeItem[],
  currency: string | undefined,
): { total: number; isLoading: boolean; isError: boolean; refetch: () => void } => {
  const { configs } = useChains()
  const summaries = usePortfolioSummaries(safeItems, currency)
  const testnetChainIds = useMemo(
    () => new Set(configs.filter((config) => config.isTestnet).map((config) => config.chainId)),
    [configs],
  )

  return {
    total: aggregateBalance(safeItems, summaries, testnetChainIds),
    isLoading: !currency || summaries.isLoading,
    isError: summaries.isError,
    refetch: summaries.refetch,
  }
}
