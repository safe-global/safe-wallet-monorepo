import type * as SpacesModule from '@/services/analytics/events/spaces'
import type * as UseSpaceMembersModule from '../../../public/hooks/useSpaceMembers'
import type { Mock } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import { AppRoutes } from '@/config/routes'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { useCurrentSpaceId } from '../../../public/hooks/useCurrentSpaceId'
import { useSpaceSafes } from '../../../public/hooks/useSpaceSafes'
import { useSpaceMembersByStatus, useIsInvited } from '../../../public/hooks/useSpaceMembers'
import { useSpacePendingTransactions } from '../../../hooks/useSpacePendingTransactions'
import useSpaceAccountsData from '@/features/myAccounts/public/hooks/useSpaceAccountsData'
import useLocalStorage from '@/services/local-storage/useLocalStorage'
import { COMPLETED_STORAGE_KEY } from '../../../hooks/useSetupWidgetDismissal'
import AggregatedBalance from '../AggregatedBalances'
import SpaceDashboard from '../index'

const MOCK_SPACE_ID = '42'
const MOCK_SAFE_ADDRESS = '0xaaaa567890abcdef1234567890abcdef12345678'
const MOCK_TX_ID = 'multisig_0xbbbb_123'
const PLAN_STATE = { status: 'free_access', tier: 'business', role: 'admin' }
const PLAN_PARAMS = { 'Plan Status': 'free_access', 'Plan Tier': 'business' }

// ---- Module mocks ----

// Cut the DialogActions -> CheckWallet -> safeCoreSDK -> chains.ts import chain (circular AppRoutes) in unit tests.
vi.mock('@/components/common/CheckWallet', () => ({
  default: ({ children }: { children: (ok: boolean) => unknown }) => children(true),
}))

const mockPush = vi.fn()
const mockReplace = vi.fn()
const mockQuery: Record<string, string> = {}
vi.mock('next/router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, pathname: '/spaces', query: mockQuery }),
}))

vi.mock('@/services/analytics', () => ({
  trackEvent: vi.fn(),
}))

vi.mock('@/services/analytics/events/spaces', async () => ({
  SPACE_EVENTS: {
    ...(await vi.importActual<typeof SpacesModule>('@/services/analytics/events/spaces')).SPACE_EVENTS,
    ADD_ACCOUNTS_MODAL: { action: 'add_accounts_modal', category: 'spaces' },
    ACCOUNTS_WIDGET_CLICKED: { action: 'accounts_widget_clicked', category: 'spaces' },
    PENDING_TX_WIDGET_CLICKED: { action: 'pending_tx_widget_clicked', category: 'spaces' },
    PENDING_TX_WIDGET_VIEW_ALL_CLICKED: { action: 'pending_tx_widget_view_all_clicked', category: 'spaces' },
    WORKSPACE_DASHBOARD_VIEWED: { action: 'workspace_dashboard_viewed', category: 'spaces' },
  },
  SPACE_LABELS: { space_dashboard_card: 'space_dashboard_card' },
}))

vi.mock('@/services/analytics/mixpanel-events', async () => ({
  ...(await vi.importActual('@/services/analytics/mixpanel-events')),
  MixpanelEventParams: {
    SAFE_ADDRESS: 'Safe Address',
    TX_ID: 'TX ID',
    PLAN_STATUS: 'Plan Status',
    PLAN_TIER: 'Plan Tier',
  },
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
// Each test sets the rows that the stub renders.
let mockPendingTxEntries: Array<{ safeAddress: string; txId: string }> = []
vi.mock('../PendingTxWidget', () => ({
  default: ({
    onItemClick,
    onViewAll,
  }: {
    onItemClick?: (safeAddress: string, txId: string) => void
    onViewAll?: () => void
  }) => (
    <>
      {onViewAll && (
        <button data-testid="pending-tx-view-all" onClick={onViewAll}>
          View all
        </button>
      )}
      {mockPendingTxEntries.map(({ safeAddress, txId }) => (
        <div
          key={txId}
          data-testid={`pending-tx-row-${txId}`}
          role="button"
          onClick={() => onItemClick?.(safeAddress, txId)}
        >
          Pending Tx {txId}
        </div>
      ))}
    </>
  ),
}))

vi.mock('@/features/myAccounts/public/components/AccountsWidget', () => ({
  default: () => null,
}))
vi.mock('@/features/myAccounts/public/hooks/useSpaceAccountsData', () => ({
  default: vi.fn(() => ({ accounts: [], isLoading: false, error: null, refetch: vi.fn() })),
}))

const mockUseSafeProAnnouncementModal = vi.fn()

vi.mock('@/features/safe-pro-announcement/public/components/SafeProAnnouncementModal', () => ({
  default: ({ open }: { open: boolean }) => (open ? <div data-testid="safe-pro-announcement-modal" /> : null),
}))
vi.mock('@/features/safe-pro-announcement/public/hooks/useSafeProAnnouncementModal', async () => ({
  ...(await vi.importActual('@/features/safe-pro-announcement/public/hooks/useSafeProAnnouncementModal')),
  useSafeProAnnouncementModal: (...args: unknown[]) => mockUseSafeProAnnouncementModal(...args),
}))

vi.mock('@/services/local-storage/useLocalStorage', () => ({ default: vi.fn(() => [{}, vi.fn()]) }))

const mockUseSpacePlan = vi.fn()
const mockUseWorkspaceLock = vi.fn()
const mockUseCheckoutReturn = vi.fn()
const mockUseSpacePlanState = vi.fn()
vi.mock('../../../hooks/useSpacePlan', () => ({ useSpacePlan: () => mockUseSpacePlan() }))
vi.mock('../../../public/hooks/useSpacePlanState', () => ({ useSpacePlanState: () => mockUseSpacePlanState() }))
vi.mock('../../../hooks/useWorkspaceLock', () => ({ useWorkspaceLock: () => mockUseWorkspaceLock() }))
vi.mock('../../../hooks/billing/useCheckoutReturn', () => ({ useCheckoutReturn: () => mockUseCheckoutReturn() }))
vi.mock('../../Plans/CheckoutReturnModals', () => ({ default: () => null }))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  cgwApi: {},
  useSpacesGetOneV1Query: () => ({ currentData: { name: 'Acme Inc' } }),
}))

const mockUseHasFeature = vi.fn()
vi.mock('@/hooks/useChains', () => ({ useHasFeature: () => mockUseHasFeature() }))

vi.mock('@/hooks/safes/useAllSafesGrouped', async () => ({
  ...(await vi.importActual('@/hooks/safes/useAllSafesGrouped')),
  flattenSafeItems: vi.fn((items: unknown[]) => items),
}))

// Stub sub-components irrelevant to tracking
vi.mock('../AddAccountsCard', () => ({ default: () => null }))
vi.mock('../AggregatedBalances', () => ({ default: vi.fn(() => null) }))
vi.mock('../../InviteBanner/PreviewInvite', () => ({ default: () => null }))
vi.mock('../../AddAccounts', () => ({ default: () => null }))
vi.mock('../../SetupWidget', () => ({
  default: function MockSetupWidget() {
    return <div data-testid="setup-widget" />
  },
}))
vi.mock('@/components/common/Track', () => {
  const Track = ({ children }: { children: React.ReactNode }) => <>{children}</>
  Track.displayName = 'Track'
  return { default: Track }
})

// ---- Helpers ----

const setPendingTxEntries = (txEntries: Array<{ safeAddress: string; txId: string }> = []) => {
  mockPendingTxEntries = txEntries
}

const getCallsForEvent = (action: string) =>
  (trackEvent as Mock).mock.calls.filter(([event]) => event.action === action)

const restoreDefaultMocks = () => {
  const useCurrentSpaceIdMock = useCurrentSpaceId as Mock
  const useSpaceSafesMock = useSpaceSafes as Mock
  const useSpaceMembersByStatusMock = useSpaceMembersByStatus as Mock
  const useIsInvitedMock = useIsInvited as Mock
  const useSpacePendingTransactionsMock = useSpacePendingTransactions as Mock
  const useSpaceAccountsDataMock = useSpaceAccountsData as Mock

  useCurrentSpaceIdMock.mockReturnValue(MOCK_SPACE_ID)
  useSpaceSafesMock.mockReturnValue({ allSafes: [{ address: MOCK_SAFE_ADDRESS, chainId: '1' }], isLoading: false })
  useSpaceMembersByStatusMock.mockReturnValue({ activeMembers: [] })
  useIsInvitedMock.mockReturnValue(false)
  useSpacePendingTransactionsMock.mockReturnValue({
    transactions: [],
    count: 0,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  })
  useSpaceAccountsDataMock.mockReturnValue({ accounts: [], isLoading: false, error: null, refetch: vi.fn() })
  mockUseHasFeature.mockReturnValue(false)
  mockUseSafeProAnnouncementModal.mockReturnValue({ isOpen: false, setIsOpen: vi.fn() })
  mockUseSpacePlan.mockReturnValue({ plan: null, status: 'none', isLoading: false, refetch: vi.fn() })
  mockUseSpacePlanState.mockReturnValue(PLAN_STATE)
  mockUseWorkspaceLock.mockReturnValue({ isLocked: false, isResolving: false, trialPeriodDays: null })
  mockUseCheckoutReturn.mockReturnValue({ status: 'idle', subscription: undefined, dismiss: vi.fn() })
}

// ---- Tests ----

describe('SpaceDashboard – total value loading', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    restoreDefaultMocks()
    setPendingTxEntries()
  })

  const lastTotalProps = () => (AggregatedBalance as Mock).mock.calls.at(-1)?.[0]

  it.each([true, false])('passes safesLoading=%s while the Workspace Safes load', (isLoading) => {
    ;(useSpaceSafes as Mock).mockReturnValue({ allSafes: [], isLoading })

    render(<SpaceDashboard />)

    expect(lastTotalProps()).toMatchObject({ safesLoading: isLoading })
  })
})

describe('SpaceDashboard – WORKSPACE_DASHBOARD_VIEWED tracking', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    restoreDefaultMocks()
    setPendingTxEntries()
  })

  it('fires WORKSPACE_DASHBOARD_VIEWED once on mount', () => {
    render(<SpaceDashboard />)

    const calls = getCallsForEvent(SPACE_EVENTS.WORKSPACE_DASHBOARD_VIEWED.action)
    expect(calls).toHaveLength(1)
  })

  it('fires WORKSPACE_DASHBOARD_VIEWED with spaceId as GA label', () => {
    render(<SpaceDashboard />)

    expect(trackEvent).toHaveBeenCalledWith(
      { ...SPACE_EVENTS.WORKSPACE_DASHBOARD_VIEWED, label: MOCK_SPACE_ID },
      expect.anything(),
    )
  })

  it('fires WORKSPACE_DASHBOARD_VIEWED with workspace_id and counts as Mixpanel params', () => {
    render(<SpaceDashboard />)

    expect(trackEvent).toHaveBeenCalledWith(expect.anything(), {
      workspace_id: MOCK_SPACE_ID,
      pending_tx_count: 0,
      member_count: 0,
      safe_count: 1,
      ...PLAN_PARAMS,
    })
  })

  it('fires WORKSPACE_DASHBOARD_VIEWED with full correct signature', () => {
    render(<SpaceDashboard />)

    expect(trackEvent).toHaveBeenCalledWith(
      { ...SPACE_EVENTS.WORKSPACE_DASHBOARD_VIEWED, label: MOCK_SPACE_ID },
      { workspace_id: MOCK_SPACE_ID, pending_tx_count: 0, member_count: 0, safe_count: 1, ...PLAN_PARAMS },
    )
  })

  it('does not fire WORKSPACE_DASHBOARD_VIEWED when spaceId is not yet available', () => {
    ;(useCurrentSpaceId as Mock).mockReturnValue(null)

    render(<SpaceDashboard />)

    const calls = getCallsForEvent(SPACE_EVENTS.WORKSPACE_DASHBOARD_VIEWED.action)
    expect(calls).toHaveLength(0)
  })

  it('waits for the plan before firing WORKSPACE_DASHBOARD_VIEWED', () => {
    mockUseSpacePlanState.mockReturnValue(null)
    const { rerender } = render(<SpaceDashboard />)
    expect(getCallsForEvent(SPACE_EVENTS.WORKSPACE_DASHBOARD_VIEWED.action)).toHaveLength(0)

    mockUseSpacePlanState.mockReturnValue(PLAN_STATE)
    rerender(<SpaceDashboard />)

    const calls = getCallsForEvent(SPACE_EVENTS.WORKSPACE_DASHBOARD_VIEWED.action)
    expect(calls).toHaveLength(1)
    expect(calls[0][1]).toMatchObject(PLAN_PARAMS)
  })

  it('does not fire WORKSPACE_DASHBOARD_VIEWED again on re-render with the same spaceId', () => {
    const { rerender } = render(<SpaceDashboard />)
    rerender(<SpaceDashboard />)

    const calls = getCallsForEvent(SPACE_EVENTS.WORKSPACE_DASHBOARD_VIEWED.action)
    expect(calls).toHaveLength(1)
  })

  it('fires WORKSPACE_DASHBOARD_VIEWED exactly once more when spaceId changes, with the new spaceId', () => {
    const spaceIdMock = useCurrentSpaceId as Mock
    const { rerender } = render(<SpaceDashboard />)

    spaceIdMock.mockReturnValue('99')
    rerender(<SpaceDashboard />)

    const calls = getCallsForEvent(SPACE_EVENTS.WORKSPACE_DASHBOARD_VIEWED.action)
    expect(calls).toHaveLength(2)
    expect(calls[0]).toEqual([
      { ...SPACE_EVENTS.WORKSPACE_DASHBOARD_VIEWED, label: MOCK_SPACE_ID },
      { workspace_id: MOCK_SPACE_ID, pending_tx_count: 0, member_count: 0, safe_count: 1, ...PLAN_PARAMS },
    ])
    expect(calls[1]).toEqual([
      { ...SPACE_EVENTS.WORKSPACE_DASHBOARD_VIEWED, label: '99' },
      { workspace_id: '99', pending_tx_count: 0, member_count: 0, safe_count: 1, ...PLAN_PARAMS },
    ])
  })
})

describe('SpaceDashboard – PENDING_TX_WIDGET_CLICKED tracking', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    restoreDefaultMocks()
    setPendingTxEntries([{ safeAddress: MOCK_SAFE_ADDRESS, txId: MOCK_TX_ID }])
  })

  it('fires PENDING_TX_WIDGET_CLICKED exactly once when a pending tx row is clicked', async () => {
    render(<SpaceDashboard />)
    fireEvent.click(await screen.findByTestId(`pending-tx-row-${MOCK_TX_ID}`))

    const calls = getCallsForEvent(SPACE_EVENTS.PENDING_TX_WIDGET_CLICKED.action)
    expect(calls).toHaveLength(1)
  })

  it('does not fire PENDING_TX_WIDGET_CLICKED before any row is clicked', async () => {
    render(<SpaceDashboard />)
    await screen.findByTestId(`pending-tx-row-${MOCK_TX_ID}`)

    const calls = getCallsForEvent(SPACE_EVENTS.PENDING_TX_WIDGET_CLICKED.action)
    expect(calls).toHaveLength(0)
  })

  it('does not fire PENDING_TX_WIDGET_CLICKED on re-renders without a click', async () => {
    const { rerender } = render(<SpaceDashboard />)
    await screen.findByTestId(`pending-tx-row-${MOCK_TX_ID}`)
    rerender(<SpaceDashboard />)

    const calls = getCallsForEvent(SPACE_EVENTS.PENDING_TX_WIDGET_CLICKED.action)
    expect(calls).toHaveLength(0)
  })

  it('fires PENDING_TX_WIDGET_CLICKED with the correct GA parameters (event action + spaceId as label)', async () => {
    render(<SpaceDashboard />)
    fireEvent.click(await screen.findByTestId(`pending-tx-row-${MOCK_TX_ID}`))

    expect(trackEvent).toHaveBeenCalledWith(
      { ...SPACE_EVENTS.PENDING_TX_WIDGET_CLICKED, label: MOCK_SPACE_ID },
      expect.anything(),
    )
  })

  it('fires PENDING_TX_WIDGET_CLICKED with the correct Mixpanel parameters (spaceId, safeAddress, txId)', async () => {
    render(<SpaceDashboard />)
    fireEvent.click(await screen.findByTestId(`pending-tx-row-${MOCK_TX_ID}`))

    expect(trackEvent).toHaveBeenCalledWith(expect.anything(), {
      spaceId: MOCK_SPACE_ID,
      [MixpanelEventParams.SAFE_ADDRESS]: MOCK_SAFE_ADDRESS,
      [MixpanelEventParams.TX_ID]: MOCK_TX_ID,
    })
  })

  it('fires PENDING_TX_WIDGET_CLICKED with full correct signature – GA label + Mixpanel params', async () => {
    render(<SpaceDashboard />)
    fireEvent.click(await screen.findByTestId(`pending-tx-row-${MOCK_TX_ID}`))

    expect(trackEvent).toHaveBeenCalledWith(
      { ...SPACE_EVENTS.PENDING_TX_WIDGET_CLICKED, label: MOCK_SPACE_ID },
      {
        spaceId: MOCK_SPACE_ID,
        [MixpanelEventParams.SAFE_ADDRESS]: MOCK_SAFE_ADDRESS,
        [MixpanelEventParams.TX_ID]: MOCK_TX_ID,
      },
    )
  })

  it('fires a separate event for each distinct row clicked, with correct per-row params', async () => {
    const secondTxId = 'multisig_0xcccc_456'
    const secondSafeAddress = '0xdddd567890abcdef1234567890abcdef12345678'
    setPendingTxEntries([
      { safeAddress: MOCK_SAFE_ADDRESS, txId: MOCK_TX_ID },
      { safeAddress: secondSafeAddress, txId: secondTxId },
    ])

    render(<SpaceDashboard />)

    fireEvent.click(await screen.findByTestId(`pending-tx-row-${MOCK_TX_ID}`))
    fireEvent.click(await screen.findByTestId(`pending-tx-row-${secondTxId}`))

    const calls = getCallsForEvent(SPACE_EVENTS.PENDING_TX_WIDGET_CLICKED.action)
    expect(calls).toHaveLength(2)
    expect(calls[0]).toEqual([
      { ...SPACE_EVENTS.PENDING_TX_WIDGET_CLICKED, label: MOCK_SPACE_ID },
      {
        spaceId: MOCK_SPACE_ID,
        [MixpanelEventParams.SAFE_ADDRESS]: MOCK_SAFE_ADDRESS,
        [MixpanelEventParams.TX_ID]: MOCK_TX_ID,
      },
    ])
    expect(calls[1]).toEqual([
      { ...SPACE_EVENTS.PENDING_TX_WIDGET_CLICKED, label: MOCK_SPACE_ID },
      {
        spaceId: MOCK_SPACE_ID,
        [MixpanelEventParams.SAFE_ADDRESS]: secondSafeAddress,
        [MixpanelEventParams.TX_ID]: secondTxId,
      },
    ])
  })
})

describe('SpaceDashboard – Safe Pro announcement', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    restoreDefaultMocks()
    setPendingTxEntries()
  })

  it('does not show the announcement while the hook keeps it closed', () => {
    render(<SpaceDashboard />)

    expect(screen.queryByTestId('safe-pro-announcement-modal')).not.toBeInTheDocument()
  })

  it('shows the announcement when the hook opens it', () => {
    mockUseSafeProAnnouncementModal.mockReturnValue({ isOpen: true, setIsOpen: vi.fn() })

    render(<SpaceDashboard />)

    expect(screen.getByTestId('safe-pro-announcement-modal')).toBeInTheDocument()
  })

  it('stays unarmed before a workspace resolves', () => {
    ;(useCurrentSpaceId as Mock).mockReturnValue(undefined)

    render(<SpaceDashboard />)

    expect(mockUseSafeProAnnouncementModal).toHaveBeenCalledWith(false)
  })

  it('stays unarmed over an invite preview', () => {
    ;(useIsInvited as Mock).mockReturnValue(true)

    render(<SpaceDashboard />)

    expect(mockUseSafeProAnnouncementModal).toHaveBeenCalledWith(false)
  })
})

describe('SpaceDashboard – locked Workspace (SAFE_PRO)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    restoreDefaultMocks()
    setPendingTxEntries([{ safeAddress: MOCK_SAFE_ADDRESS, txId: MOCK_TX_ID }])
    mockUseWorkspaceLock.mockReturnValue({ isLocked: true, isResolving: false, trialPeriodDays: 60 })
  })

  it('keeps rendering the dashboard under the lock modal and silences the announcement', async () => {
    render(<SpaceDashboard />)

    expect(await screen.findByTestId(`pending-tx-row-${MOCK_TX_ID}`)).toBeInTheDocument()
    expect(mockUseSafeProAnnouncementModal).toHaveBeenCalledWith(false)
  })

  it('keeps the announcement when the Workspace is not locked', () => {
    mockUseWorkspaceLock.mockReturnValue({ isLocked: false, isResolving: false, trialPeriodDays: null })

    render(<SpaceDashboard />)

    expect(mockUseSafeProAnnouncementModal).toHaveBeenCalledWith(true)
  })

  it('holds the announcement back while the lock is still resolving', async () => {
    mockUseWorkspaceLock.mockReturnValue({ isLocked: false, isResolving: true, trialPeriodDays: null })

    render(<SpaceDashboard />)

    expect(await screen.findByTestId(`pending-tx-row-${MOCK_TX_ID}`)).toBeInTheDocument()
    expect(mockUseSafeProAnnouncementModal).toHaveBeenCalledWith(false)
  })
})

describe('SpaceDashboard – setup widget slot', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    restoreDefaultMocks()
    setPendingTxEntries([{ safeAddress: MOCK_SAFE_ADDRESS, txId: MOCK_TX_ID }])
    ;(useSpaceSafes as Mock).mockReturnValue({ allSafes: [], isLoading: false })
  })

  afterEach(() => {
    ;(useLocalStorage as Mock).mockImplementation(() => [{}, vi.fn()])
  })

  it('shows the setup widget instead of pending transactions for a Workspace without Safes', () => {
    render(<SpaceDashboard />)

    expect(screen.getByTestId('setup-widget')).toBeInTheDocument()
    expect(screen.queryByTestId(`pending-tx-row-${MOCK_TX_ID}`)).not.toBeInTheDocument()
  })

  it('shows pending transactions when the Workspace was marked completed before', () => {
    ;(useLocalStorage as Mock).mockImplementation((key: string) =>
      key === COMPLETED_STORAGE_KEY ? [{ [MOCK_SPACE_ID]: true }, vi.fn()] : [{}, vi.fn()],
    )

    render(<SpaceDashboard />)

    expect(screen.getByTestId(`pending-tx-row-${MOCK_TX_ID}`)).toBeInTheDocument()
    expect(screen.queryByTestId('setup-widget')).not.toBeInTheDocument()
  })
})

describe('SpaceDashboard – pending transactions "View all"', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    restoreDefaultMocks()
    setPendingTxEntries([{ safeAddress: MOCK_SAFE_ADDRESS, txId: MOCK_TX_ID }])
    ;(useSpacePendingTransactions as Mock).mockReturnValue({
      transactions: [],
      count: 4,
      totalCount: 11,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    })
  })

  it('opens the Workspace Transactions page when the Transactions page is enabled', () => {
    mockUseHasFeature.mockReturnValue(true)

    render(<SpaceDashboard />)
    fireEvent.click(screen.getByTestId('pending-tx-view-all'))

    expect(mockPush).toHaveBeenCalledWith({
      pathname: AppRoutes.spaces.transactions,
      query: { spaceId: MOCK_SPACE_ID },
    })
  })

  it('fires PENDING_TX_WIDGET_VIEW_ALL_CLICKED once with the Workspace and the pending total', () => {
    mockUseHasFeature.mockReturnValue(true)

    render(<SpaceDashboard />)
    fireEvent.click(screen.getByTestId('pending-tx-view-all'))

    const calls = getCallsForEvent(SPACE_EVENTS.PENDING_TX_WIDGET_VIEW_ALL_CLICKED.action)
    expect(calls).toEqual([
      [
        { ...SPACE_EVENTS.PENDING_TX_WIDGET_VIEW_ALL_CLICKED, label: MOCK_SPACE_ID },
        { workspace_id: MOCK_SPACE_ID, pending_tx_count: 11 },
      ],
    ])
  })

  it('omits pending_tx_count from PENDING_TX_WIDGET_VIEW_ALL_CLICKED when the pending total is unknown', () => {
    mockUseHasFeature.mockReturnValue(true)
    ;(useSpacePendingTransactions as Mock).mockReturnValue({
      transactions: [],
      count: 4,
      totalCount: undefined,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    })

    render(<SpaceDashboard />)
    fireEvent.click(screen.getByTestId('pending-tx-view-all'))

    const [[, params]] = getCallsForEvent(SPACE_EVENTS.PENDING_TX_WIDGET_VIEW_ALL_CLICKED.action)
    expect(params).toEqual({ workspace_id: MOCK_SPACE_ID })
  })

  it.each([false, undefined])('hides "View all" when the Transactions page flag is %s', (flag) => {
    mockUseHasFeature.mockReturnValue(flag)

    render(<SpaceDashboard />)

    expect(screen.queryByTestId('pending-tx-view-all')).not.toBeInTheDocument()
  })
})
