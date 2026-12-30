import { useEffect, useState } from 'react'
import { flattenSafeItems } from '@/hooks/safes/useAllSafesGrouped'
import { useSpaceSafes } from '../../public/hooks/useSpaceSafes'
import { useCurrentSpaceId } from '../../public/hooks/useCurrentSpaceId'
import { useSpaceMembersByStatus, useIsInvited } from '../../public/hooks/useSpaceMembers'
import useTrackSpace from '../../hooks/useTrackSpace'
import { useSpacePendingTransactions } from '../../hooks/useSpacePendingTransactions'
import { AppRoutes } from '@/config/routes'
import PreviewInvite from '../InviteBanner/PreviewInvite'
import { SPACE_EVENTS, SPACE_LABELS } from '@/services/analytics/events/spaces'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import Track from '@/components/common/Track'
import { trackEvent } from '@/services/analytics'
import useSpaceAccountsData from '@/features/myAccounts/public/hooks/useSpaceAccountsData'
import { useSafeProAnnouncementModal } from '@/features/safe-pro-announcement/public/hooks/useSafeProAnnouncementModal'
import AddAccountsChooser from '../AddAccountsChooser'
import { useRouter } from 'next/router'
import AggregatedBalance from './AggregatedBalances'
import SetupWidget from '../SetupWidget'
import { useSetupWidgetDismissal } from '../../hooks/useSetupWidgetDismissal'
import CheckoutReturnModals from '../Plans/CheckoutReturnModals'
import { useWorkspaceLock } from '../../hooks/useWorkspaceLock'
import { useSpacePlanState } from '../../public/hooks/useSpacePlanState'
import PendingTxWidget from './PendingTxWidget'
import AccountsWidget from '@/features/myAccounts/public/components/AccountsWidget'
import SafeProAnnouncementModal from '@/features/safe-pro-announcement/public/components/SafeProAnnouncementModal'
import { useHasFeature } from '@/hooks/useChains'
import { FEATURES } from '@safe-global/utils/utils/chains'

const EmptyStateAddAction = () => {
  return (
    <Track {...SPACE_EVENTS.ADD_ACCOUNTS_MODAL} label={SPACE_LABELS.space_dashboard_card}>
      <AddAccountsChooser buttonVariant="default" buttonLabel="Manage accounts" entryPoint="dashboard" />
    </Track>
  )
}

const DASHBOARD_LIST_DISPLAY_LIMIT = 5
const PENDING_TX_DISPLAY_LIMIT = 4

const SpaceDashboard = () => {
  const { allSafes: safes, isLoading: isSafesLoading } = useSpaceSafes()
  const safeItems = flattenSafeItems(safes)
  const spaceId = useCurrentSpaceId()
  const { activeMembers } = useSpaceMembersByStatus()
  const isInvited = useIsInvited()
  const {
    transactions: pendingTxs,
    count: pendingTxCount,
    totalCount: pendingTxTotalCount,
    isLoading: isPendingTxLoading,
    error: pendingTxError,
    refetch: refetchPendingTxs,
  } = useSpacePendingTransactions(PENDING_TX_DISPLAY_LIMIT)
  const [setupDismissed, setSetupDismissed] = useState(false)
  const { isHidden: isSetupHidden } = useSetupWidgetDismissal(spaceId)
  const isTransactionsPageEnabled = useHasFeature(FEATURES.SPACE_TRANSACTIONS) === true
  useTrackSpace(safes, activeMembers)
  const router = useRouter()
  // The lock modal is mounted by AuthState; the announcement must wait until the lock is known so both never stack.
  const { isLocked, isResolving: isResolvingPlan } = useWorkspaceLock()
  const { isOpen: isAnnouncementOpen, setIsOpen: setIsAnnouncementOpen } = useSafeProAnnouncementModal(
    !isLocked && !isResolvingPlan && Boolean(spaceId) && !isInvited,
  )

  const planState = useSpacePlanState(spaceId)

  // biome-ignore lint/correctness/useExhaustiveDependencies: suppressed before the move to Biome
  useEffect(() => {
    if (!spaceId || !planState) {
      return
    }
    trackEvent(
      { ...SPACE_EVENTS.WORKSPACE_DASHBOARD_VIEWED, label: spaceId },
      {
        workspace_id: spaceId,
        pending_tx_count: pendingTxCount,
        member_count: activeMembers.length,
        safe_count: safeItems.length,
        [MixpanelEventParams.PLAN_STATUS]: planState.status,
        [MixpanelEventParams.PLAN_TIER]: planState.tier,
      },
    )
  }, [spaceId, Boolean(planState)])

  const safesToDisplay = safes.slice(0, DASHBOARD_LIST_DISPLAY_LIMIT)

  const { isLoading: isOverviewLoading, error, refetch } = useSpaceAccountsData(safesToDisplay)

  const handleViewAll = () => {
    if (spaceId) {
      router.push({ pathname: AppRoutes.spaces.safeAccounts, query: { spaceId } })
    }
  }

  const handleItemClick = (safeAddress: string) => {
    trackEvent(
      { ...SPACE_EVENTS.ACCOUNTS_WIDGET_CLICKED, label: spaceId },
      {
        spaceId,
        [MixpanelEventParams.SAFE_ADDRESS]: safeAddress,
      },
    )
    trackEvent(
      { ...SPACE_EVENTS.SAFE_SELECTED, label: spaceId },
      {
        workspace_id: spaceId,
        [MixpanelEventParams.SAFE_ADDRESS]: safeAddress,
        source: 'accounts_widget',
      },
    )
  }

  const handlePendingTxItemClick = (safeAddress: string, txId: string) => {
    trackEvent(
      { ...SPACE_EVENTS.PENDING_TX_WIDGET_CLICKED, label: spaceId },
      {
        spaceId,
        [MixpanelEventParams.SAFE_ADDRESS]: safeAddress,
        [MixpanelEventParams.TX_ID]: txId,
      },
    )
  }

  const handlePendingTxViewAll = () => {
    if (!spaceId) {
      return
    }
    trackEvent(
      { ...SPACE_EVENTS.PENDING_TX_WIDGET_VIEW_ALL_CLICKED, label: spaceId },
      {
        workspace_id: spaceId,
        ...(pendingTxTotalCount !== undefined && { pending_tx_count: pendingTxTotalCount }),
      },
    )
    router.push({ pathname: AppRoutes.spaces.transactions, query: { spaceId } })
  }

  const showSetupWidget = safeItems.length === 0 && !isSafesLoading && !setupDismissed && !isSetupHidden

  const checkoutModal = <CheckoutReturnModals />

  return (
    <>
      <SafeProAnnouncementModal open={isAnnouncementOpen} onOpenChange={setIsAnnouncementOpen} />
      {checkoutModal}

      {isInvited && <PreviewInvite />}

      <>
        <div>
          <AggregatedBalance safeItems={safeItems} safesLoading={isSafesLoading} accountsLoading={isOverviewLoading} />
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          <div data-testid="dashboard-safe-list" className="md:col-span-7">
            <AccountsWidget
              items={safesToDisplay}
              loading={isSafesLoading}
              totalCount={safes.length}
              onViewAll={handleViewAll}
              onItemClick={handleItemClick}
              emptyStateAction={<EmptyStateAddAction />}
              error={error}
              onRefresh={refetch}
            />
          </div>
          <div className="md:col-span-5">
            {showSetupWidget ? (
              <SetupWidget onDismiss={() => setSetupDismissed(true)} />
            ) : (
              <PendingTxWidget
                transactions={pendingTxs}
                loading={isPendingTxLoading}
                totalCount={pendingTxTotalCount}
                onViewAll={isTransactionsPageEnabled ? handlePendingTxViewAll : undefined}
                error={pendingTxError ? String(pendingTxError) : undefined}
                onRefresh={refetchPendingTxs}
                onItemClick={handlePendingTxItemClick}
              />
            )}
          </div>
        </div>
        {safeItems.length > 0 && (
          <div className="mt-4">
            <SetupWidget loading={isOverviewLoading} horizontal />
          </div>
        )}
      </>
    </>
  )
}

export default SpaceDashboard
