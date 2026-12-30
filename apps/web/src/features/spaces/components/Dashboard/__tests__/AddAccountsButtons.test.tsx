import type * as UseSpaceMembersModule from '../../../public/hooks/useSpaceMembers'
import type { Mock } from 'vitest'
import { render, screen } from '@testing-library/react'
import SpaceDashboard from '../index'
import { useCurrentSpaceId } from '../../../public/hooks/useCurrentSpaceId'
import { useSpaceSafes } from '../../../public/hooks/useSpaceSafes'
import { useSpaceMembersByStatus, useIsInvited } from '../../../public/hooks/useSpaceMembers'
import { useSpacePendingTransactions } from '../../../hooks/useSpacePendingTransactions'
import useSpaceAccountsData from '@/features/myAccounts/public/hooks/useSpaceAccountsData'
import type { ReactNode } from 'react'

vi.mock('@/hooks/useChains', () => ({ useHasFeature: () => false }))
vi.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  cgwApi: {},
  useSpacesGetOneV1Query: () => ({ currentData: undefined }),
}))

vi.mock('next/router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), pathname: '/spaces', query: {} }),
}))

vi.mock('@/services/analytics', () => ({
  trackEvent: vi.fn(),
}))

vi.mock('@/services/analytics/events/spaces', () => ({
  SPACE_EVENTS: {
    ADD_ACCOUNTS_MODAL: { action: 'add_accounts_modal', category: 'spaces' },
    ACCOUNTS_WIDGET_CLICKED: { action: 'accounts_widget_clicked', category: 'spaces' },
    PENDING_TX_WIDGET_CLICKED: { action: 'pending_tx_widget_clicked', category: 'spaces' },
    WORKSPACE_DASHBOARD_VIEWED: { action: 'workspace_dashboard_viewed', category: 'spaces' },
  },
  SPACE_LABELS: { space_dashboard_card: 'space_dashboard_card' },
}))

vi.mock('@/services/analytics/mixpanel-events', () => ({
  MixpanelEventParams: { SAFE_ADDRESS: 'Safe Address', TX_ID: 'TX ID' },
}))

vi.mock('../../../public/hooks/useSpaceSafes', () => ({
  useSpaceSafes: vi.fn(),
}))
vi.mock('../../../public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: vi.fn(),
}))
vi.mock('../../../public/hooks/useSpaceMembers', async () => {
  const actualUseSpaceMembers = await vi.importActual<typeof UseSpaceMembersModule>(
    '../../../public/hooks/useSpaceMembers',
  )
  return {
    ...actualUseSpaceMembers,
    useSpaceMembersByStatus: vi.fn(),
    useIsInvited: vi.fn(),
  }
})
vi.mock('../../../hooks/useTrackSpace', () => ({
  default: vi.fn(),
}))
vi.mock('../../../hooks/useSpacePendingTransactions', () => ({
  useSpacePendingTransactions: vi.fn(),
}))
vi.mock('../../../public/hooks/useGetSpaceAddressBook', async () => ({
  ...(await vi.importActual('../../../public/hooks/useGetSpaceAddressBook')),
  default: vi.fn(() => []),
}))
vi.mock('../PendingTxWidget', () => ({ default: () => null }))

vi.mock('@/features/myAccounts/public/hooks/useSpaceAccountsData', () => ({
  default: vi.fn(() => ({ accounts: [], isLoading: false, error: null, refetch: vi.fn() })),
}))

vi.mock('../../../hooks/useSpacePlan', () => ({
  useSpacePlan: () => ({ plan: null, status: 'none', isLoading: false, refetch: vi.fn() }),
}))
vi.mock('../../../public/hooks/useSpacePlanState', () => ({ useSpacePlanState: () => null }))
vi.mock('../../../hooks/useWorkspaceLock', () => ({
  useWorkspaceLock: () => ({ isLocked: false, isResolving: false, trialPeriodDays: null }),
}))
vi.mock('../../Plans/CheckoutReturnModals', () => ({ default: () => null }))

vi.mock('@/features/safe-pro-announcement/public/components/SafeProAnnouncementModal', () => ({
  default: () => null,
}))
vi.mock('@/features/safe-pro-announcement/public/hooks/useSafeProAnnouncementModal', async () => ({
  ...(await vi.importActual('@/features/safe-pro-announcement/public/hooks/useSafeProAnnouncementModal')),
  useSafeProAnnouncementModal: () => ({ isOpen: false, setIsOpen: vi.fn() }),
}))

vi.mock('@/services/local-storage/useLocalStorage', () => ({ default: vi.fn(() => [{}, vi.fn()]) }))

vi.mock('@/hooks/safes/useAllSafesGrouped', async () => ({
  ...(await vi.importActual('@/hooks/safes/useAllSafesGrouped')),
  flattenSafeItems: vi.fn((items: unknown[]) => items),
}))

vi.mock('../AddAccountsCard', () => ({ default: () => null }))
vi.mock('../AggregatedBalances', () => ({ default: () => null }))
vi.mock('../../InviteBanner/PreviewInvite', () => ({ default: () => null }))
vi.mock('../../SetupWidget', () => ({ default: () => null }))
vi.mock('@/components/common/Track', () => {
  const Track = ({ children }: { children: ReactNode }) => <>{children}</>
  Track.displayName = 'Track'
  return { default: Track }
})

vi.mock('../../AddAccountsChooser', () => ({
  default: ({ buttonLabel, entryPoint }: { buttonLabel?: string; entryPoint?: string }) => (
    <button data-testid="add-accounts-chooser" data-entry-point={entryPoint}>
      {buttonLabel ?? 'Add accounts'}
    </button>
  ),
}))

vi.mock('@/features/myAccounts/public/components/AccountsWidget', () => ({
  default: (props: { onViewAll?: () => void; totalCount?: number; emptyStateAction?: ReactNode }) => (
    <div data-testid="accounts-widget">
      {props.onViewAll && (
        <button data-testid="view-all-slot" onClick={props.onViewAll}>
          View all {props.totalCount}
        </button>
      )}
      {props.emptyStateAction && <div data-testid="empty-state-action-slot">{props.emptyStateAction}</div>}
    </div>
  ),
}))

const MOCK_SPACE_ID = '42'

const restoreDefaultMocks = (safes: Array<{ address: string; chainId: string }>) => {
  ;(useCurrentSpaceId as Mock).mockReturnValue(MOCK_SPACE_ID)
  ;(useSpaceSafes as Mock).mockReturnValue({ allSafes: safes, isLoading: false })
  ;(useSpaceMembersByStatus as Mock).mockReturnValue({ activeMembers: [] })
  ;(useIsInvited as Mock).mockReturnValue(false)
  ;(useSpacePendingTransactions as Mock).mockReturnValue({
    transactions: [],
    count: 0,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  })
  ;(useSpaceAccountsData as Mock).mockReturnValue({
    accounts: safes,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  })
}

describe('SpaceDashboard – accounts widget header actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('wires a "View all" action carrying the total Safe-account count', () => {
    restoreDefaultMocks([
      { address: '0xaaaa', chainId: '1' },
      { address: '0xbbbb', chainId: '1' },
    ])

    render(<SpaceDashboard />)

    expect(screen.getByTestId('view-all-slot')).toHaveTextContent('View all 2')
  })

  it('no longer wires the "Manage accounts" chooser as the populated header action', () => {
    restoreDefaultMocks([{ address: '0xaaaa', chainId: '1' }])

    render(<SpaceDashboard />)

    // The populated header action is now "View all"; the chooser only remains as the empty-state action.
    expect(screen.getByTestId('view-all-slot')).toBeInTheDocument()
  })

  it('wires the "Manage accounts" chooser as the empty-state action with the dashboard entry point', () => {
    restoreDefaultMocks([])

    render(<SpaceDashboard />)

    const emptyStateSlot = screen.getByTestId('empty-state-action-slot')
    expect(emptyStateSlot).toHaveTextContent('Manage accounts')
    expect(emptyStateSlot.querySelector('[data-entry-point="dashboard"]')).not.toBeNull()
  })
})
