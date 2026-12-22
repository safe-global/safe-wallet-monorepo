import { useCallback, useLayoutEffect, useMemo, useState, type ReactElement } from 'react'
import { formatCurrencyPrecise } from '@safe-global/utils/utils/formatNumber'
import SkeletonTxList from '@safe-global/views/components/common/PaginatedTxns/SkeletonTxList'
import { AssetsNoteRow } from '@safe-global/views/features/spaces/components/SpaceAssets/AssetsRows'
import SpaceAssetsTable from '@safe-global/views/features/spaces/components/SpaceAssets/SpaceAssetsTable'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@safe-global/views/components/ui/tabs'
import SpaceAssetsToolbar from '@safe-global/views/features/spaces/components/SpaceAssets/SpaceAssetsToolbar'
import SpaceAssetsTotals from '@safe-global/views/features/spaces/components/SpaceAssets/SpaceAssetsTotals'
import {
  SpaceAssetsEmpty,
  SpaceAssetsLoadError,
  SpaceAssetsNoMatches,
} from '@safe-global/views/features/spaces/components/SpaceAssets/SpaceAssetsStates'
import { useSafeNameResolver } from '@/hooks/useAllAddressBooks'
import { flattenSafeItems } from '@/hooks/safes/useAllSafesGrouped'
import useChains from '@/hooks/useChains'
import useCurrency from '@/hooks/useCurrency'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import { useTrackOnce } from '@/services/analytics/useTrackOnce'
import { useCurrentSpaceId } from '../../public/hooks/useCurrentSpaceId'
import { useSpaceSafes } from '../../public/hooks/useSpaceSafes'
import useStaggeredLimit from '../../hooks/useStaggeredLimit'
import SearchTransactions from '../SpaceTransactions/TransactionsToolbar/SearchTransactions'
import HoldingsRows from './HoldingsRows'
import ChainAssetsLoader from './ChainAssetsLoader'
import UnavailableAssetsAlert from './UnavailableAssetsAlert'
import { useAssetsToolbar } from './useAssetsToolbar'
import { useSafeNames } from './useSafeNames'
import {
  aggregateReports,
  filterAssetsSafes,
  groupHoldings,
  hasAssetsFilters,
  NO_ASSETS_FILTERS,
  searchHoldings,
  summarizeHoldings,
  toAssetsKey,
  toAssetsSafes,
  type AssetHolding,
  type AssetsFilters,
  type ChainAssetsReport,
  type HoldingsGroup,
} from './utils'

const LOAD_BATCH_SIZE = 3
const LOAD_BATCH_DELAY_MS = 300
type AssetsTab = HoldingsGroup['id']

const EMPTY_LABELS: Record<AssetsTab, string> = { tokens: 'No tokens', positions: 'No positions' }

const isSameReport = (a: ChainAssetsReport | undefined, b: ChainAssetsReport) =>
  a?.state === b.state && a.isPartial === b.isPartial && a.isRetrying === b.isRetrying && a.holdings === b.holdings

// Shows the totals as loading until the currency is known
const totalsOf = (summary: { tokens: number; positions: number }, currency: string | undefined, isLoading: boolean) =>
  currency
    ? {
        total: formatCurrencyPrecise(summary.tokens + summary.positions, currency),
        tokens: formatCurrencyPrecise(summary.tokens, currency),
        positions: formatCurrencyPrecise(summary.positions, currency),
        isLoading,
      }
    : { total: '', tokens: '', positions: '', isLoading: true }

const TrackPositionsTab = () => {
  const spaceId = useCurrentSpaceId()
  useTrackOnce(SPACE_EVENTS.ASSETS_POSITIONS_TAB_OPENED, { workspace_id: spaceId })
  return null
}

const SpaceAssets = (): ReactElement => {
  const { allSafes, isLoading, isError, refetch } = useSpaceSafes()
  const currency = useCurrency()
  const { configs } = useChains()
  const getName = useSafeNameResolver()
  const [filters, setFilters] = useState<AssetsFilters>(NO_ASSETS_FILTERS)
  const [search, setSearch] = useState('')
  const [searchKey, setSearchKey] = useState(0)
  const [tab, setTab] = useState<AssetsTab>('tokens')
  const [reports, setReports] = useState<Record<string, ChainAssetsReport>>({})
  const [retryKey, setRetryKey] = useState(0)
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const [scrollsX, setScrollsX] = useState(false)

  // Pins the first column only while the table is wider than its panel, as in the queue
  useLayoutEffect(() => {
    const table = panel?.querySelector('table')
    if (!panel || !table) {
      return
    }
    const update = () => setScrollsX(panel.scrollWidth > panel.clientWidth)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(panel)
    observer.observe(table)
    return () => observer.disconnect()
  }, [panel])

  const safes = useMemo(() => toAssetsSafes(flattenSafeItems(allSafes)), [allSafes])
  const shownSafes = useMemo(() => filterAssetsSafes(safes, filters), [safes, filters])
  const shownPairs = useMemo(
    () => shownSafes.flatMap((safe) => safe.chainIds.map((chainId) => ({ chainId, safeAddress: safe.address }))),
    [shownSafes],
  )
  const loadLimit = useStaggeredLimit(shownPairs.length, LOAD_BATCH_SIZE, LOAD_BATCH_DELAY_MS)
  const safeNames = useSafeNames(safes)
  const toolbar = useAssetsToolbar(safes, filters, setFilters)

  const onReport = useCallback((chainId: string, address: string, report: ChainAssetsReport) => {
    const key = toAssetsKey(chainId, address)
    setReports((current) => (isSameReport(current[key], report) ? current : { ...current, [key]: report }))
  }, [])

  const shownReports = useMemo(
    () => shownPairs.map(({ chainId, safeAddress }) => reports[toAssetsKey(chainId, safeAddress)]),
    [shownPairs, reports],
  )
  const { isLoading: isLoadingAssets, loadingCount, isPartial } = aggregateReports(shownReports)
  const failedPairs = shownPairs.filter((_, index) => {
    const report = shownReports[index]
    return report?.state === 'error' || report?.state === 'unsupported' || !!report?.isPartial
  })
  const isRetrying = shownReports.some((report) => !!report?.isRetrying)

  const holdings = useMemo(() => shownReports.flatMap((report) => report?.holdings ?? []), [shownReports])
  const describe = useCallback(
    (holding: AssetHolding) => [
      safeNames[holding.safeAddress.toLowerCase()] || getName(holding.safeAddress, holding.chainId),
      configs.find((chain) => chain.chainId === holding.chainId)?.chainName ?? '',
    ],
    [safeNames, getName, configs],
  )
  const searched = useMemo(() => searchHoldings(holdings, search, describe), [holdings, search, describe])
  const groups = useMemo(() => groupHoldings(searched.holdings), [searched])
  const summary = summarizeHoldings(searched.holdings)

  const clearAll = () => {
    toolbar.onClear()
    setSearch('')
    setSearchKey((key) => key + 1)
  }

  if (isError) {
    return <SpaceAssetsLoadError onRetry={refetch} />
  }
  if (isLoading) {
    return <SkeletonTxList />
  }
  if (safes.length === 0) {
    return <SpaceAssetsEmpty />
  }

  const isNarrowed = hasAssetsFilters(filters) || search !== ''
  const rowsOf = (id: AssetsTab) => groups.find((group) => group.id === id)?.rows ?? []

  const tabContent = (id: AssetsTab) => {
    const rows = rowsOf(id)
    const hasNoMatches =
      shownSafes.length === 0 || (isNarrowed && !isLoadingAssets && rows.length === 0 && failedPairs.length === 0)

    if (hasNoMatches) {
      return <SpaceAssetsNoMatches onClear={clearAll} />
    }

    return (
      <SpaceAssetsTable panelRef={setPanel} scrollsX={scrollsX}>
        {/* A new search opens the rows it matches again, even ones closed by hand */}
        <HoldingsRows key={search} rows={rows} safeNames={safeNames} expandedRowIds={searched.expandedRowIds} />
        {isLoadingAssets && (
          <AssetsNoteRow isLoading>
            {`Loading the assets of ${loadingCount} more Safe ${loadingCount === 1 ? 'network' : 'networks'}…`}
          </AssetsNoteRow>
        )}
        {!isLoadingAssets && rows.length === 0 && <AssetsNoteRow>{EMPTY_LABELS[id]}</AssetsNoteRow>}
      </SpaceAssetsTable>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {shownPairs.map(({ chainId, safeAddress }, index) => (
        <ChainAssetsLoader
          key={toAssetsKey(chainId, safeAddress)}
          chainId={chainId}
          address={safeAddress}
          skip={index >= loadLimit}
          retryKey={retryKey}
          onReport={onReport}
        />
      ))}

      <SpaceAssetsTotals
        {...totalsOf(summary, currency, isLoadingAssets && holdings.length === 0)}
        isPartial={isPartial}
      />

      {/* The Transactions page's tabs */}
      <Tabs value={tab} onValueChange={(value) => setTab(value as AssetsTab)}>
        <TabsList variant="underline" className="mb-4">
          <TabsTrigger value="tokens" className="cursor-pointer">
            Tokens
          </TabsTrigger>
          <TabsTrigger value="positions" className="cursor-pointer">
            Positions
          </TabsTrigger>
        </TabsList>

        <div className="flex flex-col gap-6">
          <SpaceAssetsToolbar
            {...toolbar}
            search={
              <SearchTransactions
                key={searchKey}
                onSearch={setSearch}
                label="Search assets"
                placeholder="Assets, Safes, networks, protocols…"
              />
            }
          />

          {failedPairs.length > 0 && (
            <div className="flex justify-end">
              <UnavailableAssetsAlert
                safes={failedPairs}
                isRetrying={isRetrying}
                onRetry={() => setRetryKey((key) => key + 1)}
              />
            </div>
          )}

          <TabsContent value="tokens">{tabContent('tokens')}</TabsContent>
          <TabsContent value="positions">
            <TrackPositionsTab />
            {tabContent('positions')}
          </TabsContent>
        </div>
      </Tabs>
    </div>
  )
}

export default SpaceAssets
