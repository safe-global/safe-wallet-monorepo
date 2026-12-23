import type { PortfolioSummaries, SafeRef } from '@/features/portfolio/public/hooks/usePortfolioSummaries'

/** Workspace total: the sum of the Safes' summaries, testnets left out. */
export const aggregateBalance = (
  safes: SafeRef[],
  summaries: Pick<PortfolioSummaries, 'getSummary'>,
  testnetChainIds: Set<string>,
): number =>
  safes.reduce((total, { chainId, address }) => {
    if (testnetChainIds.has(chainId)) {
      return total
    }
    return total + Number(summaries.getSummary(chainId, address)?.fiatTotal ?? 0)
  }, 0)
