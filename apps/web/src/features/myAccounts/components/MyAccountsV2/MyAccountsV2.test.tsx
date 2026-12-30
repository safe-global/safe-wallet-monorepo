import { render, screen } from '@/tests/test-utils'
import MyAccountsV2 from './MyAccountsV2'
import type { UseMigrationPromptReturn } from '../../hooks/useMigrationPrompt'

const mockWallet = vi.fn()
vi.mock('@/hooks/wallets/useWallet', () => ({ default: () => mockWallet() }))

const mockMigration = vi.fn()
vi.mock('../../hooks/useMigrationPrompt', () => ({ default: () => mockMigration() }))

vi.mock('../../hooks/useTrackedSafesCount', () => ({ default: () => undefined }))

vi.mock('@/hooks/safes/useAllSafesGrouped', async () => ({
  ...(await vi.importActual('@/hooks/safes/useAllSafesGrouped')),
  useAllSafesGrouped: () => ({ allMultiChainSafes: [], allSingleSafes: [] }),
}))

const mockOpen = vi.fn()
vi.mock('@/components/common/TrustedSafesModal/useTrustedSafesModal', () => ({
  default: () => ({ open: mockOpen }),
}))

// Mock leaf children so the test focuses on MyAccountsV2's branching.
vi.mock('../AccountsNavigation', () => ({ default: () => <div data-testid="accounts-nav" /> }))
vi.mock('./components/GetStartedCard', () => ({
  default: () => <div data-testid="get-started-card" />,
}))
vi.mock('./components/AccountsSearch', () => ({
  default: () => <div data-testid="accounts-search" />,
}))
vi.mock('./components/TrustedAccountsActions', () => ({
  default: () => <div data-testid="trusted-actions" />,
}))
vi.mock('./components/AccountsList', () => ({ default: () => <div data-testid="accounts-list" /> }))
vi.mock('@/components/common/SafeListSortToggle', () => ({
  default: () => <div data-testid="sort-toggle" />,
}))
vi.mock('@/components/common/TrustedSafesModal', () => ({
  default: () => <div data-testid="trusted-modal" />,
}))
vi.mock('../DataWidget', () => ({ DataWidget: () => <div data-testid="data-widget" /> }))

const mockUseIsSafeProAnnouncementEnabled = vi.fn()
vi.mock('@/features/safe-pro-announcement/public/hooks/useIsSafeProAnnouncementEnabled', () => ({
  useIsSafeProAnnouncementEnabled: () => mockUseIsSafeProAnnouncementEnabled(),
}))
vi.mock('@/features/safe-pro-announcement/public/components/SafeProBanner', () => ({
  default: () => <div data-testid="safe-pro-banner" />,
}))
vi.mock('@/features/safe-pro-announcement/public/components/SafeProWorkspacesBanner', () => ({
  default: () => <div data-testid="safe-pro-workspaces-banner" />,
}))
vi.mock('@/components/common/AddTrustedSafesCard', () => ({
  default: ({ onAdd }: { onAdd: () => void }) => (
    <button data-testid="add-trusted-safes-card" onClick={onAdd}>
      empty state
    </button>
  ),
}))

const migrationState = (overrides: Partial<UseMigrationPromptReturn>): UseMigrationPromptReturn => ({
  shouldShowPrompt: false,
  availableSafeCount: 0,
  hasPinnedSafes: false,
  hasAssociatedSafes: false,
  isLoading: false,
  ...overrides,
})

describe('MyAccountsV2', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseIsSafeProAnnouncementEnabled.mockReturnValue(false)
  })

  describe('SAFE_PRO_ANNOUNCEMENT banner', () => {
    it.each([
      ['Get started', null, { hasPinnedSafes: false }, 'safe-pro-banner'],
      ['empty', {}, { hasPinnedSafes: false }, 'safe-pro-banner'],
      ['list', {}, { hasPinnedSafes: true }, 'safe-pro-workspaces-banner'],
    ])('renders above the %s state when the flag is on', (_label, wallet, migration, testId) => {
      mockWallet.mockReturnValue(wallet)
      mockMigration.mockReturnValue(migrationState(migration))
      mockUseIsSafeProAnnouncementEnabled.mockReturnValue(true)

      render(<MyAccountsV2 />)

      expect(screen.getByTestId(testId)).toBeInTheDocument()
    })

    it('stays hidden when the flag is off', () => {
      mockWallet.mockReturnValue({})
      mockMigration.mockReturnValue(migrationState({ hasPinnedSafes: true }))

      render(<MyAccountsV2 />)

      expect(screen.queryByTestId('safe-pro-workspaces-banner')).not.toBeInTheDocument()
    })
  })

  it('shows the Get started card when no wallet is connected and nothing is pinned', () => {
    mockWallet.mockReturnValue(null)
    mockMigration.mockReturnValue(migrationState({ hasPinnedSafes: false }))

    render(<MyAccountsV2 />)

    expect(screen.getByTestId('get-started-card')).toBeInTheDocument()
    expect(screen.queryByTestId('add-trusted-safes-card')).not.toBeInTheDocument()
    expect(screen.queryByTestId('accounts-search')).not.toBeInTheDocument()
  })

  it('shows the empty-state card and data widget (but no toolbar) when a wallet has no trusted Safes', () => {
    mockWallet.mockReturnValue({ address: '0x123' })
    mockMigration.mockReturnValue(migrationState({ hasPinnedSafes: false }))

    render(<MyAccountsV2 />)

    expect(screen.getByTestId('add-trusted-safes-card')).toBeInTheDocument()
    expect(screen.getByTestId('data-widget')).toBeInTheDocument()
    expect(screen.queryByTestId('accounts-search')).not.toBeInTheDocument()
    expect(screen.queryByTestId('trusted-actions')).not.toBeInTheDocument()
    expect(screen.queryByTestId('accounts-list')).not.toBeInTheDocument()
  })

  it('shows the toolbar, list and data widget when the user has trusted Safes', () => {
    mockWallet.mockReturnValue({ address: '0x123' })
    mockMigration.mockReturnValue(migrationState({ hasPinnedSafes: true, hasAssociatedSafes: true }))

    render(<MyAccountsV2 />)

    expect(screen.getByTestId('accounts-search')).toBeInTheDocument()
    expect(screen.getByTestId('trusted-actions')).toBeInTheDocument()
    expect(screen.getByTestId('accounts-list')).toBeInTheDocument()
    expect(screen.getByTestId('data-widget')).toBeInTheDocument()
    expect(screen.queryByTestId('add-trusted-safes-card')).not.toBeInTheDocument()
  })

  it('does not flash the empty-state card while safes are still loading', () => {
    mockWallet.mockReturnValue({ address: '0x123' })
    mockMigration.mockReturnValue(migrationState({ hasPinnedSafes: false, isLoading: true }))

    render(<MyAccountsV2 />)

    expect(screen.queryByTestId('add-trusted-safes-card')).not.toBeInTheDocument()
    expect(screen.getByTestId('accounts-list')).toBeInTheDocument()
  })

  it('opens the trusted-safes modal from the empty-state card CTA', async () => {
    mockWallet.mockReturnValue({ address: '0x123' })
    mockMigration.mockReturnValue(migrationState({ hasPinnedSafes: false }))

    render(<MyAccountsV2 />)
    screen.getByTestId('add-trusted-safes-card').click()

    expect(mockOpen).toHaveBeenCalledTimes(1)
  })
})
