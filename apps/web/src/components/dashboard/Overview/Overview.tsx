import { type ReactElement } from 'react'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useVisibleBalances } from '@/hooks/useVisibleBalances'
import useSafeTotalBalance from '@/hooks/useSafeTotalBalance'
import TotalAssetValue from '@/components/balances/TotalAssetValue'
import OverviewSkeleton from '@safe-global/views/components/dashboard/Overview/OverviewSkeleton'
import ActionsTray from '@/features/actions-tray/public/components/ActionsTray'
import PortfolioRefreshHint from '@/features/portfolio/public/components/PortfolioRefreshHint'
import InlineRetryError from '@safe-global/views/components/common/InlineRetryError'

const Overview = (): ReactElement => {
  const { safe, safeLoading, safeLoaded } = useSafeInfo()
  const { loading: balancesLoading } = useVisibleBalances()
  const { fiatTotal, noAssets, isError, refetch } = useSafeTotalBalance()
  const isInitialState = !safeLoaded && !safeLoading
  const isLoading = safeLoading || balancesLoading || isInitialState

  if (isLoading) {
    return <OverviewSkeleton />
  }

  return (
    <section
      className="overflow-hidden rounded-3xl bg-[var(--color-background-paper)] px-6 pb-3 pt-5"
      data-testid="overview-widget"
    >
      {/* Refresh hint pinned to the top, actions to the bottom so they line up with the balance,
          which keeps the hint from overlapping them when they wrap onto a second row. */}
      <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-stretch">
        <div className="flex items-end">
          {isError ? (
            <InlineRetryError message="Failed to load the total balance" onRetry={refetch} />
          ) : (
            <TotalAssetValue fiatTotal={fiatTotal} size="lg" title="Total balance" />
          )}
        </div>

        <div className="flex flex-col items-start gap-4 md:items-end">
          <PortfolioRefreshHint entryPoint="Dashboard" />

          {/* `mt-auto` rather than a `justify-between` on the column: that only reaches the bottom
              while the hint above is also rendered, and the hint is conditional — with the actions
              alone in the column they sat at the top, level with the balance's label instead of its
              figure. */}
          {safe.deployed && (
            <div className="md:mt-auto">
              <ActionsTray noAssets={noAssets} />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default Overview
