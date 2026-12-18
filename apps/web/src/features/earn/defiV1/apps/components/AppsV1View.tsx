import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/router'
import { Plus } from 'lucide-react'
import type { SafeApp } from '@safe-global/store/gateway/AUTO_GENERATED/safe-apps'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@safe-global/views/components/ui/alert-dialog'
import { Button } from '@safe-global/views/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@safe-global/views/components/ui/tabs'
import { Typography } from '@safe-global/views/components/ui/typography'
import { AddCustomAppModal } from '@/components/safe-apps/AddCustomAppModal'
import SafeAppsZeroResultsPlaceholder from '@/components/safe-apps/SafeAppsZeroResultsPlaceholder'
import { getSafeAppUrl } from '@/components/safe-apps/SafeAppCard'
import { getUniqueTags } from '@/components/safe-apps/utils'
import { SAFE_APPS_DEMO_SAFE_MAINNET } from '@/config/constants'
import { AppRoutes } from '@/config/routes'
import useChainId from '@/hooks/useChainId'
import useChains, { useCurrentChain } from '@/hooks/useChains'
import { useSafeLinkQuery } from '@/hooks/useSafeLinkQuery'
import { trackSafeAppEvent } from '@/services/analytics'
import { SAFE_APPS_EVENTS, SAFE_APPS_LABELS } from '@/services/analytics/events/safeApps'
import { SafeAppLaunchLocation } from '@/services/analytics/mixpanel-events'
import { IDLE_MIX, OPPORTUNITIES, TREASURY_TOTAL } from '../../opportunities'
import { idleByAsset, summariseTreasury } from '../../shelf'
import { initialPositions } from '../../components/DefiV1Page'
import { MoveFundsDialog, type HubTab } from '../../components/MoveFundsDialog'
import { SetUpInvestmentFlow } from '../../components/SetUpInvestmentStepper'
import {
  buildRows,
  findShared,
  groupApps,
  pickFeatured,
  toRow,
  type AppGroup,
  type AppRow,
  type AppsGroupBy,
} from '../catalogue'
import type { AppsV1Config, AppsView } from '../context'
import { APPS_V1_COPY } from '../copy'
import { AppPreviewDrawer } from './AppPreviewDrawer'
import { AppsGrid } from './AppsGrid'
import { AppsTable } from './AppsTable'
import { AppsToolbar } from './AppsToolbar'
import { BuiltInCards } from './BuiltInCards'
import { FeaturedApps } from './FeaturedApps'
import { SellingPoints } from './SellingPoints'

type Tab = 'apps' | 'custom'

const COPY = APPS_V1_COPY
const DEMO_CHAIN_ID = '1'
const IDLE_BALANCES = idleByAsset(summariseTreasury(TREASURY_TOTAL, initialPositions({ scope: 'safe' })).idle, IDLE_MIX)
const INVEST_OPTIONS = OPPORTUNITIES.filter((item) => item.access === 'all')

const RemoveCustomAppDialog = ({
  app,
  onCancel,
  onConfirm,
}: {
  app: SafeApp | null
  onCancel: () => void
  onConfirm: (app: SafeApp) => void
}) => (
  <AlertDialog
    open={app !== null}
    onOpenChange={(open) => {
      if (!open) {
        onCancel()
      }
    }}
  >
    <AlertDialogContent size="sm" data-testid="remove-custom-app-dialog">
      <AlertDialogHeader>
        <AlertDialogTitle>{COPY.removeDialog.title(app?.name ?? '')}</AlertDialogTitle>
        <AlertDialogDescription>{COPY.removeDialog.body}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{COPY.removeDialog.cancel}</AlertDialogCancel>
        <AlertDialogAction variant="destructive" onClick={() => app && onConfirm(app)}>
          {COPY.removeDialog.confirm}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
)

const NoCustomApps = ({ onAdd }: { onAdd: () => void }) => (
  <div className="flex flex-col items-center gap-3 py-12 text-center" data-testid="no-custom-apps">
    <Typography variant="h4">{COPY.noCustom.title}</Typography>
    <Typography variant="paragraph-small" color="muted">
      {COPY.noCustom.body}
    </Typography>
    <Button variant="outline" onClick={onAdd}>
      <Plus />
      {COPY.addCustom}
    </Button>
  </div>
)

/** DES-201 prototype: the Apps page as cards, with Safe's own actions and featured apps on top and previews in a drawer. */
export const AppsV1View = ({
  config,
  allApps,
  filteredApps,
  customApps,
  query,
  onQuery,
  selectedCategories,
  onCategories,
  batchOnly,
  onBatchOnly,
  pinnedIds,
  onTogglePin,
  onAddCustom,
  onRemoveCustom,
}: {
  config: AppsV1Config
  allApps: SafeApp[]
  filteredApps: SafeApp[]
  customApps: SafeApp[]
  query: string
  onQuery: (value: string) => void
  selectedCategories: string[]
  onCategories: (value: string[]) => void
  batchOnly: boolean
  onBatchOnly: (value: boolean) => void
  pinnedIds: Set<number>
  onTogglePin: (appId: number) => void
  onAddCustom: (app: SafeApp) => void
  onRemoveCustom?: (app: SafeApp) => void
}) => {
  const router = useRouter()
  const safeLinkQuery = useSafeLinkQuery()
  const chainId = useChainId()
  const chain = useCurrentChain()
  const { configs } = useChains()
  const [previewRow, setPreviewRow] = useState<AppRow | null>(null)
  const [tab, setTab] = useState<Tab>('apps')
  const [groupBy, setGroupBy] = useState<AppsGroupBy>('job')
  const [view, setView] = useState<AppsView>(config.view)
  const [hubTab, setHubTab] = useState<HubTab>('swap')
  const [isMoving, setIsMoving] = useState(false)
  const [isAddingCustom, setIsAddingCustom] = useState(false)
  const [removing, setRemoving] = useState<SafeApp | null>(null)
  const sharedHandled = useRef(false)
  const hasSafe = !config.noSafe && Boolean(router.query.safe)
  const sharedParam = typeof router.query.app === 'string' ? router.query.app : undefined

  const categories = useMemo(
    () =>
      getUniqueTags(allApps).map((value) => ({
        value,
        count: allApps.filter((app) => app.tags.includes(value)).length,
      })),
    [allApps],
  )
  const featured = useMemo(() => pickFeatured(allApps), [allApps])
  const allRows = useMemo(
    () => [...allApps.map((app) => toRow(app)), ...customApps.map((app) => toRow(app, true))],
    [allApps, customApps],
  )

  const chainName = useCallback(
    (id: string) => configs.find((item) => item.chainId === id)?.chainName ?? `Chain ${id}`,
    [configs],
  )
  const isPinned = (row: AppRow) => Boolean(row.app && pinnedIds.has(row.app.id))

  const groups = useMemo((): AppGroup[] => {
    const filters = { query, categories: selectedCategories, batchOnly }
    if (tab === 'custom') {
      const rows = buildRows({ filteredApps: [], customApps, ...filters })
      return rows.length > 0 ? [{ key: 'custom', title: COPY.groups.custom, rows }] : []
    }
    return groupApps(buildRows({ filteredApps, customApps: [], ...filters }), groupBy, {
      pinnedIds,
      jobTitle: (job) => COPY.jobs[job],
      chainName,
      currentChainId: chainId,
      titles: COPY.groups,
    })
  }, [tab, filteredApps, customApps, query, selectedCategories, batchOnly, groupBy, pinnedIds, chainName, chainId])

  useEffect(() => {
    if (sharedHandled.current || !sharedParam) {
      return
    }
    const row = findShared(allRows, sharedParam)
    if (!row) {
      return
    }
    sharedHandled.current = true
    if (row.custom) {
      setTab('custom')
    }
    setPreviewRow(row)
  }, [sharedParam, allRows])

  const closePreview = () => {
    setPreviewRow(null)
    if (!sharedParam) {
      return
    }
    const { app: _shared, ...rest } = router.query
    void router.replace({ pathname: router.pathname, query: rest }, undefined, { shallow: true })
  }

  const launch = (app: SafeApp) => {
    trackSafeAppEvent({ ...SAFE_APPS_EVENTS.OPEN_APP, label: SAFE_APPS_LABELS.apps_all }, app, {
      launchLocation: SafeAppLaunchLocation.SAFE_APPS_LIST,
    })
  }

  const previewList = useMemo(() => groups.flatMap((group) => group.rows).filter((row) => row.app), [groups])

  const openBuiltIn = (row: AppRow) => {
    if (row.builtIn === 'treasury') {
      setHubTab('deposit')
      setIsMoving(true)
      return
    }
    if (row.builtIn) {
      setHubTab(row.builtIn)
      setIsMoving(true)
    }
  }

  const onSelect = (row: AppRow) => (row.app ? setPreviewRow(row) : openBuiltIn(row))

  const onOpen = (row: AppRow) => {
    if (!row.app) {
      return openBuiltIn(row)
    }
    if (!hasSafe) {
      return setPreviewRow(row)
    }
    launch(row.app)
    router.push(getSafeAppUrl(router, safeLinkQuery, row.app.url))
  }

  const createSafe = () => router.push({ pathname: AppRoutes.newSafe.create, query: { chain: chain?.shortName } })

  const tryDemo = (row: AppRow) =>
    router.push({
      pathname: AppRoutes.apps.open,
      // eslint-disable-next-line no-restricted-syntax -- The demo Safe is in no Workspace
      query: { safe: SAFE_APPS_DEMO_SAFE_MAINNET, appUrl: row.app?.url },
    })

  const togglePin = (row: AppRow) => row.app && onTogglePin(row.app.id)
  const addCustom = () => setIsAddingCustom(true)
  const requestRemove = onRemoveCustom ? setRemoving : undefined
  const confirmRemove = (app: SafeApp) => {
    onRemoveCustom?.(app)
    setRemoving(null)
    if (previewRow?.custom && previewRow.app?.id === app.id) {
      closePreview()
    }
  }
  const showFeatured = tab === 'apps' && !query && selectedCategories.length === 0 && !batchOnly

  return (
    <div className="flex flex-col gap-6 pt-5" data-testid="apps-v1">
      <div className="flex flex-col gap-2">
        <Typography as="h1" variant="h3">
          {COPY.title}
        </Typography>
        <SellingPoints />
      </div>

      <BuiltInCards onOpen={onSelect} />

      <div className="flex flex-col gap-4">
        <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
          <TabsList variant="underline">
            <TabsTrigger value="apps" data-testid="apps-tab-apps">
              {COPY.tabs.apps}
            </TabsTrigger>
            <TabsTrigger value="custom" data-testid="apps-tab-custom">
              {COPY.tabs.custom}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <AppsToolbar
          onQuery={onQuery}
          categories={categories}
          selectedCategories={selectedCategories}
          onCategories={onCategories}
          batchOnly={batchOnly}
          onBatchOnly={onBatchOnly}
          groupBy={groupBy}
          onGroupBy={setGroupBy}
          view={view}
          onView={setView}
          onNew={addCustom}
          showGroupBy={tab === 'apps'}
        />

        {showFeatured && <FeaturedApps items={featured} onSelect={onSelect} />}

        {tab === 'custom' && customApps.length === 0 ? (
          <NoCustomApps onAdd={addCustom} />
        ) : view === 'table' ? (
          <AppsTable
            groups={groups}
            isPinned={isPinned}
            onSelect={onSelect}
            onOpen={onOpen}
            onTogglePin={togglePin}
            onRemoveCustom={requestRemove}
            chainName={chainName}
          />
        ) : (
          <AppsGrid
            groups={groups}
            isPinned={isPinned}
            onSelect={onSelect}
            onOpen={onOpen}
            onTogglePin={togglePin}
            onRemoveCustom={requestRemove}
            showHeaders={tab === 'apps'}
          />
        )}

        {query && groups.length === 0 && <SafeAppsZeroResultsPlaceholder searchQuery={query} />}
      </div>

      <AppPreviewDrawer
        row={previewRow}
        list={previewList}
        isPinned={isPinned}
        onTogglePin={togglePin}
        onNavigate={setPreviewRow}
        onOpen={onOpen}
        onClose={closePreview}
        chainName={chainName}
        currentChainId={chainId}
        hasSafe={hasSafe}
        onCreateSafe={createSafe}
        onTryDemo={previewRow?.chainIds.includes(DEMO_CHAIN_ID) ? tryDemo : undefined}
        onRemove={requestRemove && ((row) => row.app && requestRemove(row.app))}
      />

      <RemoveCustomAppDialog app={removing} onCancel={() => setRemoving(null)} onConfirm={confirmRemove} />

      <AddCustomAppModal
        open={isAddingCustom}
        onClose={() => setIsAddingCustom(false)}
        onSave={onAddCustom}
        safeAppsList={allApps}
      />

      <MoveFundsDialog
        open={isMoving}
        tab={hubTab}
        onTabChange={setHubTab}
        balances={IDLE_BALANCES}
        deposit={(tabs) => (
          <SetUpInvestmentFlow
            tabs={tabs}
            opportunity={null}
            options={INVEST_OPTIONS}
            nested={false}
            onClose={() => setIsMoving(false)}
            onCreate={() => undefined}
            onView={() => router.push({ pathname: AppRoutes.earn, query: router.query })}
          />
        )}
        onClose={() => setIsMoving(false)}
      />
    </div>
  )
}
