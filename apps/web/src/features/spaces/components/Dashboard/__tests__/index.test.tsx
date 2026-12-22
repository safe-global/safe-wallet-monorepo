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
jest.mock('@/components/common/CheckWallet', () => ({
  __esModule: true,
  default: ({ children }: { children: (ok: boolean) => unknown }) => children(true),
}))

const mockPush = jest.fn()
const mockReplace = jest.fn()
const mockQuery: Record<string, string> = {}
jest.mock('next/router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, pathname: '/spaces', query: mockQuery }),
}))

jest.mock('@/services/analytics', () => ({
  trackEvent: jest.fn(),
}))

jest.mock('@/services/analytics/events/spaces', () => ({
  SPACE_EVENTS: {
    ...jest.requireActual('@/services/analytics/events/spaces').SPACE_EVENTS,
    ADD_ACCOUNTS_MODAL: { action: 'add_accounts_modal', category: 'spaces' },
    ACCOUNTS_WIDGET_CLICKED: { action: 'accounts_widget_clicked', category: 'spaces' },
    PENDING_TX_WIDGET_CLICKED: { action: 'pending_tx_widget_clicked', category: 'spaces' },
    PENDING_TX_WIDGET_VIEW_ALL_CLICKED: { action: 'pending_tx_widget_view_all_clicked', category: 'spaces' },
    WORKSPACE_DASHBOARD_VIEWED: { action: 'workspace_dashboard_viewed', category: 'spaces' },
  },
  SPACE_LABELS: { space_dashboard_card: 'space_dashboard_card' },
}))

jest.mock('@/services/analytics/mixpanel-events', () => ({
  ...jest.requireActual('@/services/analytics/mixpanel-events'),
  MixpanelEventParams: {
    SAFE_ADDRESS: 'Safe Address',
    TX_ID: 'TX ID',
    PLAN_STATUS: 'Plan Status',
    PLAN_TIER: 'Plan Tier',
  },
}))

jest.mock('../../../public/hooks/useSpaceSafes', () => ({
  useSpaceSafes: jest.fn(),
}))
jest.mock('../../../public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: jest.fn(),
}))
jest.mock('../../../public/hooks/useSpaceMembers', () => ({
  get MemberStatus() {
    return jest.requireActual('../../../public/hooks/useSpaceMembers').MemberStatus
  },
  get MEMBER_ALIAS_MAX_LENGTH() {
    return jest.requireActual('../../../public/hooks/useSpaceMembers').MEMBER_ALIAS_MAX_LENGTH
  },
  get getMemberDisplayName() {
    return jest.requireActual('../../../public/hooks/useSpaceMembers').getMemberDisplayName
  },
  get sanitizeMemberAlias() {
    return jest.requireActual('../../../public/hooks/useSpaceMembers').sanitizeMemberAlias
  },
  get isAdmin() {
    return jest.requireActual('../../../public/hooks/useSpaceMembers').isAdmin
  },
  get isActiveAdmin() {
    return jest.requireActual('../../../public/hooks/useSpaceMembers').isActiveAdmin
  },
  get isInviteExpired() {
    return jest.requireActual('../../../public/hooks/useSpaceMembers').isInviteExpired
  },
  get useCurrentMembership() {
    return jest.requireActual('../../../public/hooks/useSpaceMembers').useCurrentMembership
  },
  get useCurrentMemberProfile() {
    return jest.requireActual('../../../public/hooks/useSpaceMembers').useCurrentMemberProfile
  },
  get useIsActiveMember() {
    return jest.requireActual('../../../public/hooks/useSpaceMembers').useIsActiveMember
  },
  get useIsAdmin() {
    return jest.requireActual('../../../public/hooks/useSpaceMembers').useIsAdmin
  },
  useSpaceMembersByStatus: jest.fn(),
  useIsInvited: jest.fn(),
}))
jest.mock('../../../hooks/useTrackSpace', () => ({
  __esModule: true,
  default: jest.fn(),
}))
jest.mock('../../../hooks/useSpacePendingTransactions', () => ({
  useSpacePendingTransactions: jest.fn(),
}))
jest.mock('../../../public/hooks/useGetSpaceAddressBook', () => ({
  ...jest.requireActual('../../../public/hooks/useGetSpaceAddressBook'),
  __esModule: true,
  default: jest.fn(() => []),
}))
// Each test sets the rows that the stub renders.
let mockPendingTxEntries: Array<{ safeAddress: string; txId: string }> = []
jest.mock('../PendingTxWidget', () => ({
  __esModule: true,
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

jest.mock('@/features/myAccounts/public/components/AccountsWidget', () => ({
  __esModule: true,
  default: () => null,
}))
jest.mock('@/features/myAccounts/public/hooks/useSpaceAccountsData', () => ({
  __esModule: true,
  default: jest.fn(() => ({ accounts: [], isLoading: false, error: null, refetch: jest.fn() })),
}))

const mockUseSafeProAnnouncementModal = jest.fn()

jest.mock('@/features/safe-pro-announcement/public/components/SafeProAnnouncementModal', () => ({
  __esModule: true,
  default: ({ open }: { open: boolean }) => (open ? <div data-testid="safe-pro-announcement-modal" /> : null),
}))
jest.mock('@/features/safe-pro-announcement/public/hooks/useSafeProAnnouncementModal', () => ({
  ...jest.requireActual('@/features/safe-pro-announcement/public/hooks/useSafeProAnnouncementModal'),
  useSafeProAnnouncementModal: (...args: unknown[]) => mockUseSafeProAnnouncementModal(...args),
}))

jest.mock('@/services/local-storage/useLocalStorage', () => jest.fn(() => [{}, jest.fn()]))

const mockUseSpacePlan = jest.fn()
const mockUseWorkspaceLock = jest.fn()
const mockUseCheckoutReturn = jest.fn()
const mockUseSpacePlanState = jest.fn()
jest.mock('../../../hooks/useSpacePlan', () => ({ useSpacePlan: () => mockUseSpacePlan() }))
jest.mock('../../../public/hooks/useSpacePlanState', () => ({ useSpacePlanState: () => mockUseSpacePlanState() }))
jest.mock('../../../hooks/useWorkspaceLock', () => ({ useWorkspaceLock: () => mockUseWorkspaceLock() }))
jest.mock('../../../hooks/billing/useCheckoutReturn', () => ({ useCheckoutReturn: () => mockUseCheckoutReturn() }))
jest.mock('../../Plans/CheckoutReturnModals', () => ({ __esModule: true, default: () => null }))

jest.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  useSpacesGetOneV1Query: () => ({ currentData: { name: 'Acme Inc' } }),
}))

const mockUseHasFeature = jest.fn()
jest.mock('@/hooks/useChains', () => ({ useHasFeature: () => mockUseHasFeature() }))

jest.mock('@/hooks/safes/useAllSafesGrouped', () => ({
  ...jest.requireActual('@/hooks/safes/useAllSafesGrouped'),
  flattenSafeItems: jest.fn((items: unknown[]) => items),
}))

// Stub sub-components irrelevant to tracking
jest.mock('../AddAccountsCard', () => () => null)
jest.mock('../AggregatedBalances', () => ({ __esModule: true, default: jest.fn(() => null) }))
jest.mock('../../InviteBanner/PreviewInvite', () => () => null)
jest.mock('../../AddAccounts', () => () => null)
jest.mock(
  '../../SetupWidget',
  () =>
    function MockSetupWidget() {
      return <div data-testid="setup-widget" />
    },
)
jest.mock('@/components/common/Track', () => {
  const Track = ({ children }: { children: React.ReactNode }) => <>{children}</>
  Track.displayName = 'Track'
  return Track
})

// ---- Helpers ----

const setPendingTxEntries = (txEntries: Array<{ safeAddress: string; txId: string }> = []) => {
  mockPendingTxEntries = txEntries
}

const getCallsForEvent = (action: string) =>
  (trackEvent as jest.Mock).mock.calls.filter(([event]) => event.action === action)

const restoreDefaultMocks = () => {
  const useCurrentSpaceIdMock = useCurrentSpaceId as jest.Mock
  const useSpaceSafesMock = useSpaceSafes as jest.Mock
  const useSpaceMembersByStatusMock = useSpaceMembersByStatus as jest.Mock
  const useIsInvitedMock = useIsInvited as jest.Mock
  const useSpacePendingTransactionsMock = useSpacePendingTransactions as jest.Mock
  const useSpaceAccountsDataMock = useSpaceAccountsData as jest.Mock

  useCurrentSpaceIdMock.mockReturnValue(MOCK_SPACE_ID)
  useSpaceSafesMock.mockReturnValue({ allSafes: [{ address: MOCK_SAFE_ADDRESS, chainId: '1' }], isLoading: false })
  useSpaceMembersByStatusMock.mockReturnValue({ activeMembers: [] })
  useIsInvitedMock.mockReturnValue(false)
  useSpacePendingTransactionsMock.mockReturnValue({
    transactions: [],
    count: 0,
    isLoading: false,
    error: null,
    refetch: jest.fn(),
  })
  useSpaceAccountsDataMock.mockReturnValue({ accounts: [], isLoading: false, error: null, refetch: jest.fn() })
  mockUseHasFeature.mockReturnValue(false)
  mockUseSafeProAnnouncementModal.mockReturnValue({ isOpen: false, setIsOpen: jest.fn() })
  mockUseSpacePlan.mockReturnValue({ plan: null, status: 'none', isLoading: false, refetch: jest.fn() })
  mockUseSpacePlanState.mockReturnValue(PLAN_STATE)
  mockUseWorkspaceLock.mockReturnValue({ isLocked: false, isResolving: false, trialPeriodDays: null })
  mockUseCheckoutReturn.mockReturnValue({ status: 'idle', subscription: undefined, dismiss: jest.fn() })
}

// ---- Tests ----

describe('SpaceDashboard – total value loading', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    restoreDefaultMocks()
    setPendingTxEntries()
  })

  const lastTotalProps = () => (AggregatedBalance as jest.Mock).mock.calls.at(-1)?.[0]

  it.each([true, false])('passes safesLoading=%s while the Workspace Safes load', (isLoading) => {
    ;(useSpaceSafes as jest.Mock).mockReturnValue({ allSafes: [], isLoading })

    render(<SpaceDashboard />)

    expect(lastTotalProps()).toMatchObject({ safesLoading: isLoading })
  })
})

describe('SpaceDashboard – WORKSPACE_DASHBOARD_VIEWED tracking', () => {
  beforeEach(() => {
    jest.clearAllMocks()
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
    ;(useCurrentSpaceId as jest.Mock).mockReturnValue(null)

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
    const spaceIdMock = useCurrentSpaceId as jest.Mock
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
    jest.clearAllMocks()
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
    jest.clearAllMocks()
    restoreDefaultMocks()
    setPendingTxEntries()
  })

  it('does not show the announcement while the hook keeps it closed', () => {
    render(<SpaceDashboard />)

    expect(screen.queryByTestId('safe-pro-announcement-modal')).not.toBeInTheDocument()
  })

  it('shows the announcement when the hook opens it', () => {
    mockUseSafeProAnnouncementModal.mockReturnValue({ isOpen: true, setIsOpen: jest.fn() })

    render(<SpaceDashboard />)

    expect(screen.getByTestId('safe-pro-announcement-modal')).toBeInTheDocument()
  })

  it('stays unarmed before a workspace resolves', () => {
    ;(useCurrentSpaceId as jest.Mock).mockReturnValue(undefined)

    render(<SpaceDashboard />)

    expect(mockUseSafeProAnnouncementModal).toHaveBeenCalledWith(false)
  })

  it('stays unarmed over an invite preview', () => {
    ;(useIsInvited as jest.Mock).mockReturnValue(true)

    render(<SpaceDashboard />)

    expect(mockUseSafeProAnnouncementModal).toHaveBeenCalledWith(false)
  })
})

describe('SpaceDashboard – locked Workspace (SAFE_PRO)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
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
    jest.clearAllMocks()
    restoreDefaultMocks()
    setPendingTxEntries([{ safeAddress: MOCK_SAFE_ADDRESS, txId: MOCK_TX_ID }])
    ;(useSpaceSafes as jest.Mock).mockReturnValue({ allSafes: [], isLoading: false })
  })

  afterEach(() => {
    ;(useLocalStorage as jest.Mock).mockImplementation(() => [{}, jest.fn()])
  })

  it('shows the setup widget instead of pending transactions for a Workspace without Safes', () => {
    render(<SpaceDashboard />)

    expect(screen.getByTestId('setup-widget')).toBeInTheDocument()
    expect(screen.queryByTestId(`pending-tx-row-${MOCK_TX_ID}`)).not.toBeInTheDocument()
  })

  it('shows pending transactions when the Workspace was marked completed before', () => {
    ;(useLocalStorage as jest.Mock).mockImplementation((key: string) =>
      key === COMPLETED_STORAGE_KEY ? [{ [MOCK_SPACE_ID]: true }, jest.fn()] : [{}, jest.fn()],
    )

    render(<SpaceDashboard />)

    expect(screen.getByTestId(`pending-tx-row-${MOCK_TX_ID}`)).toBeInTheDocument()
    expect(screen.queryByTestId('setup-widget')).not.toBeInTheDocument()
  })
})

describe('SpaceDashboard – pending transactions "View all"', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    restoreDefaultMocks()
    setPendingTxEntries([{ safeAddress: MOCK_SAFE_ADDRESS, txId: MOCK_TX_ID }])
    ;(useSpacePendingTransactions as jest.Mock).mockReturnValue({
      transactions: [],
      count: 4,
      totalCount: 11,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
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
    ;(useSpacePendingTransactions as jest.Mock).mockReturnValue({
      transactions: [],
      count: 4,
      totalCount: undefined,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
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
