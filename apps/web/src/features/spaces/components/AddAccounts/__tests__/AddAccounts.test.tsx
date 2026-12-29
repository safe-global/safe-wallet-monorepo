import { act, fireEvent, render, screen, waitFor, within } from '@/tests/test-utils'
import AddAccounts from '../index'

jest.mock('@/features/address-poisoning/public/hooks/useSimilarityClusters', () => ({
  __esModule: true,
  default: () => ({ flagged: new Set<string>(), groupIdByAddress: new Map<string, string>() }),
}))

jest.mock('../AddManually', () => ({
  __esModule: true,
  default: ({
    disabled,
    handleAddSafe,
  }: {
    disabled?: boolean
    handleAddSafe: (data: { address: string; chainId: string }) => void
  }) => (
    <div data-testid="add-manually" data-disabled={String(!!disabled)}>
      <button
        type="button"
        data-testid="add-manually-polygon"
        onClick={() => handleAddSafe({ address: '0x0000000000000000000000000000000000001234', chainId: '137' })}
      />
    </div>
  ),
}))

// The heavy accounts table is exercised in its own suite; here we only need to observe the items it receives.
jest.mock('@/features/myAccounts/public/components/SafeAccountsTable', () => ({
  __esModule: true,
  default: (props: {
    items: Array<{ chainId: string; address: string; safes?: unknown[] }>
    selection?: { onToggle: (line: unknown, next: boolean) => void; isAtLimit?: boolean }
    'data-testid'?: string
  }) => (
    <div
      data-testid={props['data-testid']}
      data-count={props.items.length}
      data-leaves={props.items.flatMap((item) => item.safes ?? [item]).length}
      data-locked={String(Boolean(props.selection?.isAtLimit))}
      onClick={() => {
        const [item] = props.items
        const variant = item.safes ? 'group' : 'single'
        props.selection?.onToggle({ key: `${item.chainId}:${item.address}`, variant, source: item }, true)
      }}
    >
      {props.items.map((item) => {
        const key = `${item.chainId}:${item.address}`
        return (
          <button
            key={key}
            type="button"
            data-testid={`uncheck-${key}`}
            onClick={(event) => {
              event.stopPropagation()
              props.selection?.onToggle({ key, variant: 'single', source: item }, false)
            }}
          />
        )
      })}
    </div>
  ),
}))

const mockTrustedOpen = jest.fn()
const mockTrustedClose = jest.fn()
jest.mock('@/components/common/TrustedSafesModal/useTrustedSafesModal', () => ({
  __esModule: true,
  default: () => ({ open: mockTrustedOpen, close: mockTrustedClose, isOpen: false }),
}))

jest.mock('@/components/common/TrustedSafesModal/ManageTrustedSafesContent', () => ({
  __esModule: true,
  default: ({ onSecondary, onSaved }: { onSecondary: () => void; onSaved?: () => void }) => (
    <div data-testid="manage-trusted-content">
      <button data-testid="manage-content-back" onClick={onSecondary}>
        content-back
      </button>
      <button data-testid="manage-content-save" onClick={() => onSaved?.()}>
        content-save
      </button>
    </div>
  ),
}))

jest.mock('@/components/common/Track', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

let mockWalletValue: { address: string } | null = { address: '0xWallet' }
jest.mock('@/hooks/wallets/useWallet', () => ({
  __esModule: true,
  default: () => mockWalletValue,
}))

let mockChainConfigs = [{ chainId: '1' }]
jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => ({ configs: mockChainConfigs }),
}))

let mockAllOwned: Record<string, string[]> = {}
const mockUseAllOwnedSafes = jest.fn<readonly [Record<string, string[]>, boolean], [string]>(() => [
  mockAllOwned,
  false,
])
jest.mock('@/hooks/safes/useAllOwnedSafes', () => ({
  __esModule: true,
  default: (address: string) => mockUseAllOwnedSafes(address),
}))
jest.mock('@/hooks/safes/useSafesSearch', () => ({
  useSafesSearch: (safes: Array<{ address: string }>, query: string) =>
    query ? safes.filter((safe) => safe.address.includes(query)) : safes,
}))

const mockRefreshSpaceEntitlements = jest.fn()
jest.mock('@/services/entitlements/refreshSpaceEntitlements', () => ({
  refreshSpaceEntitlements: (...args: unknown[]) => mockRefreshSpaceEntitlements(...args),
}))

let mockIsAdmin = true
let mockSpaceSafes: Array<{ chainId: string; address: string }> = []
let mockSpaceSafesLoading = false
let mockSafeLimit: { limit: number | null | undefined; isError: boolean } = { limit: 40, isError: false }
const mockRetryLimit = jest.fn()
jest.mock('../../../public/hooks/useSpaceSafeLimit', () => ({
  useSpaceSafeLimit: () => ({ ...mockSafeLimit, isLoading: false, retry: mockRetryLimit }),
}))
jest.mock('../../../hooks/useSeatUpsell', () => ({
  useSeatUpsell: () => ({ isSafePro: false, tierName: undefined, limit: null, plansHref: '/spaces/plans' }),
}))

let mockSpaceAddressBook: Array<{ address: string; name: string; chainIds: string[] }> = []
let mockAddressBookError = false
const mockUpsertWorkspaceNames = jest.fn().mockResolvedValue({})
const mockPrepareNames = jest.fn<{ items?: unknown[]; error?: string }, [unknown[]]>((items) => ({ items }))
let mockSpaceId: string | null = '1'
jest.mock('../../../public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: () => mockSpaceId,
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
  get useSpaceMembersByStatus() {
    return jest.requireActual('../../../public/hooks/useSpaceMembers').useSpaceMembersByStatus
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
  get useIsInvited() {
    return jest.requireActual('../../../public/hooks/useSpaceMembers').useIsInvited
  },
  useIsAdmin: () => mockIsAdmin,
}))
jest.mock('../../../public/hooks/useSpaceSafes', () => ({
  useSpaceSafes: () => ({ allSafes: mockSpaceSafes, isLoading: mockSpaceSafesLoading }),
}))
jest.mock('../../../public/hooks/useIsQualifiedSafe', () => ({
  __esModule: true,
  default: () => false,
}))
jest.mock('../../../public/hooks/useGetSpaceAddressBook', () => ({
  ...jest.requireActual('../../../public/hooks/useGetSpaceAddressBook'),
  useSpaceAddressBookState: () => ({ items: mockSpaceAddressBook, isLoading: false, isError: mockAddressBookError }),
}))
jest.mock('../../../public/hooks/useUpsertWorkspaceSafeName', () => ({
  ...jest.requireActual('../../../public/hooks/useUpsertWorkspaceSafeName'),
  useUpsertWorkspaceSafeNames: () => mockUpsertWorkspaceNames,
  usePrepareWorkspaceSafeNames: () => mockPrepareNames,
}))
jest.mock('../../../utils', () => ({
  ...jest.requireActual('../../../utils'),
  getChainIdsParam: () => '',
}))

// The naming fields are covered by their own suite; this stub enters a name through the shared form.
let mockEnteredName = 'Treasury'
jest.mock('../../NameAccounts/NameAccountsFields', () => ({
  ...jest.requireActual('../../NameAccounts/NameAccountsFields'),
  __esModule: true,
  default: function NameAccountsFields({ items }: { items: Array<{ address: string }> }) {
    const { useEffect } = require('react')
    const { useFormContext } = require('react-hook-form')
    const { setValue } = useFormContext()
    useEffect(() => {
      items.forEach((item) => setValue(`names.${item.address.toLowerCase()}`, mockEnteredName))
    }, [items, setValue])
    return <div data-testid="name-accounts-fields" data-count={items.length} />
  },
}))

const mockAddSafesToSpace = jest.fn()
const mockRemoveSafesFromSpace = jest.fn()

jest.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  useSpaceSafesCreateV1Mutation: () => [mockAddSafesToSpace, {}],
  useSpaceSafesDeleteV1Mutation: () => [mockRemoveSafesFromSpace, {}],
}))

const TRUSTED_ADDRESS = '0x0000000000000000000000000000000000001234'
const OTHER_ADMIN_ADDRESS = '0x0000000000000000000000000000000000005678'
const withTrusted = {
  initialReduxState: {
    addedSafes: { '1': { [TRUSTED_ADDRESS]: { owners: [], threshold: 1 } } },
  },
}

describe('AddAccounts — wallet connection state', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockChainConfigs = [{ chainId: '1' }]
    mockWalletValue = { address: '0xWallet' }
    mockAllOwned = {}
    mockIsAdmin = true
    mockSpaceSafes = []
    mockSpaceSafesLoading = false
  })

  it('shows trusted safes in the list', () => {
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)
    expect(screen.getByTestId('add-accounts-safes-table')).toHaveAttribute('data-count', '1')
  })

  // Owned-safes enumeration (the captcha-protected owners endpoint) is deferred until the modal
  // opens: while closed the hook is called with an empty address so the request is skipped.
  it('does not enumerate owned safes while the modal is closed', () => {
    render(<AddAccounts />)

    expect(mockUseAllOwnedSafes).toHaveBeenCalledWith('')
    expect(mockUseAllOwnedSafes).not.toHaveBeenCalledWith('0xWallet')
  })

  it('enumerates owned safes once the modal is open', () => {
    render(<AddAccounts externalOpen onExternalClose={() => {}} />)

    expect(mockUseAllOwnedSafes).toHaveBeenCalledWith('0xWallet')
  })

  it('explains My accounts and offers Manage list inside the "Add from My accounts" section', () => {
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)

    const section = screen.getByRole('region', { name: 'Add from My accounts' })
    expect(within(section).getByText(/Only Safe accounts you confirmed appear here/)).toBeInTheDocument()
    expect(within(section).getByTestId('open-manage-trusted-safes')).toHaveTextContent('Manage list')
  })

  it('says every trusted Safe is already in the Workspace when there is nothing left to add', () => {
    mockSpaceSafes = [{ chainId: '1', address: TRUSTED_ADDRESS }]
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)

    const section = screen.getByRole('region', { name: 'Add from My accounts' })
    expect(within(section).getByTestId('open-manage-trusted-safes')).toBeInTheDocument()
    expect(within(section).getByText('All your accounts are already in this Workspace.')).toBeInTheDocument()
  })

  it('points to Manage list when there are no trusted Safes', () => {
    mockSpaceSafes = [{ chainId: '1', address: OTHER_ADMIN_ADDRESS }]
    render(<AddAccounts externalOpen onExternalClose={() => {}} />)

    const section = screen.getByRole('region', { name: 'Add from My accounts' })
    expect(within(section).getByText(/No accounts yet/)).toBeInTheDocument()
  })

  it('lists a Safe added by address on a new chain of a listed address', () => {
    mockChainConfigs = [{ chainId: '1' }, { chainId: '137' }]
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)

    fireEvent.click(screen.getByTestId('add-manually-polygon'))

    expect(screen.getByTestId('add-accounts-safes-table')).toHaveAttribute('data-leaves', '2')
  })

  it('searches both sections and hides a section with no match', () => {
    mockSpaceSafes = [{ chainId: '1', address: OTHER_ADMIN_ADDRESS }]
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)

    fireEvent.change(screen.getByTestId('add-accounts-search-input'), { target: { value: '5678' } })
    act(() => jest.advanceTimersByTime(300))

    expect(screen.getByTestId('add-accounts-workspace-table')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Add from My accounts' })).not.toBeInTheDocument()

    fireEvent.change(screen.getByTestId('add-accounts-search-input'), { target: { value: 'ffff' } })
    act(() => jest.advanceTimersByTime(300))

    expect(screen.getByText('No safes match your search')).toBeInTheDocument()
  })

  it('lists a trusted Safe that is already in the Workspace only in the Workspace section', () => {
    mockSpaceSafes = [{ chainId: '1', address: TRUSTED_ADDRESS }]
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)

    expect(screen.getByTestId('add-accounts-workspace-table')).toHaveAttribute('data-count', '1')
    expect(screen.queryByTestId('add-accounts-safes-table')).not.toBeInTheDocument()
  })

  it('lists a Workspace Safe that is not in My accounts', () => {
    mockSpaceSafes = [{ chainId: '1', address: OTHER_ADMIN_ADDRESS }]
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)

    expect(screen.getByTestId('add-accounts-workspace-table')).toHaveAttribute('data-count', '1')
    expect(screen.getByTestId('add-accounts-safes-table')).toHaveAttribute('data-count', '1')
  })

  it('keeps the manual add affordance available', () => {
    render(<AddAccounts externalOpen onExternalClose={() => {}} />)
    expect(screen.getByTestId('add-manually')).toBeInTheDocument()
  })
})

describe('AddAccounts — Safe account limit', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockWalletValue = { address: '0xWallet' }
    mockAllOwned = {}
    mockIsAdmin = true
    mockSpaceSafes = []
    mockSpaceSafesLoading = false
    mockSafeLimit = { limit: 40, isError: false }
    mockChainConfigs = [{ chainId: '1' }]
    mockSpaceAddressBook = []
  })

  it('counts a Safe on several networks as one account', () => {
    mockChainConfigs = [{ chainId: '1' }, { chainId: '137' }]
    const safe = { owners: [], threshold: 1 }
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, {
      initialReduxState: { addedSafes: { '1': { [TRUSTED_ADDRESS]: safe }, '137': { [TRUSTED_ADDRESS]: safe } } },
    })

    fireEvent.click(screen.getByTestId('add-accounts-safes-table'))

    expect(screen.getByTestId('selected-count')).toHaveTextContent('1 of 40 in Workspace')
    expect(screen.getByTestId('add-accounts-button')).toHaveTextContent('Save')
  })

  it('counts against a known limit and leaves picking open below it', () => {
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)

    expect(screen.getByTestId('selected-count')).toHaveTextContent('0 of 40 in Workspace')
    expect(screen.getByTestId('add-accounts-safes-table')).toHaveAttribute('data-locked', 'false')
    expect(screen.getByTestId('add-manually')).toHaveAttribute('data-disabled', 'false')
  })

  it('shows no limit and locks picking while the limit is unknown', () => {
    mockSafeLimit = { limit: undefined, isError: false }
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)

    expect(screen.getByTestId('selected-count')).toHaveTextContent(/^\s*0 in Workspace$/)
    expect(screen.getByTestId('add-accounts-safes-table')).toHaveAttribute('data-locked', 'true')
    expect(screen.getByTestId('add-manually')).toHaveAttribute('data-disabled', 'true')
    expect(screen.queryByTestId('safe-limit-error')).not.toBeInTheDocument()
  })

  const renderAtLimitWithOneWorkspaceSafe = () => {
    mockSafeLimit = { limit: 1, isError: false }
    mockSpaceSafes = [{ chainId: '1', address: OTHER_ADMIN_ADDRESS }]
    mockSpaceAddressBook = [{ address: TRUSTED_ADDRESS, name: 'Named', chainIds: ['1'] }]
    mockRemoveSafesFromSpace.mockResolvedValue({ data: {} })
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)
  }

  const swapAndSave = () => {
    fireEvent.click(screen.getByTestId(`uncheck-1:${OTHER_ADMIN_ADDRESS}`))
    fireEvent.click(screen.getByTestId('add-accounts-safes-table'))
    fireEvent.submit(screen.getByTestId('add-accounts-button').closest('form')!)
  }

  it('unlocks picking when a Workspace Safe is unchecked at the limit', () => {
    renderAtLimitWithOneWorkspaceSafe()

    expect(screen.getByTestId('selected-count')).toHaveTextContent('1 of 1 in Workspace')
    expect(screen.getByTestId('add-accounts-safes-table')).toHaveAttribute('data-locked', 'true')

    fireEvent.click(screen.getByTestId(`uncheck-1:${OTHER_ADMIN_ADDRESS}`))

    expect(screen.getByTestId('selected-count')).toHaveTextContent('0 of 1 in Workspace')
    expect(screen.getByTestId('add-accounts-safes-table')).toHaveAttribute('data-locked', 'false')
  })

  it('saves a swap by removing the unchecked Safe and adding the checked one', async () => {
    mockAddSafesToSpace.mockResolvedValue({ data: {} })
    renderAtLimitWithOneWorkspaceSafe()
    swapAndSave()

    await waitFor(() =>
      expect(mockAddSafesToSpace).toHaveBeenCalledWith(
        expect.objectContaining({
          createSpaceSafesDto: expect.objectContaining({ safes: [{ chainId: '1', address: TRUSTED_ADDRESS }] }),
        }),
      ),
    )
    expect(mockRemoveSafesFromSpace).toHaveBeenCalledWith(
      expect.objectContaining({ deleteSpaceSafesDto: { safes: [{ chainId: '1', address: OTHER_ADMIN_ADDRESS }] } }),
    )
  })

  it('adds the removed Safe back and shows the error when the add fails', async () => {
    mockAddSafesToSpace
      .mockResolvedValueOnce({ error: { status: 500, data: { message: 'Add failed' } } })
      .mockResolvedValueOnce({ data: {} })
    renderAtLimitWithOneWorkspaceSafe()
    swapAndSave()

    expect(await screen.findByText('Add failed')).toBeInTheDocument()
    expect(mockAddSafesToSpace).toHaveBeenLastCalledWith(
      expect.objectContaining({ createSpaceSafesDto: { safes: [{ chainId: '1', address: OTHER_ADMIN_ADDRESS }] } }),
    )
  })

  it('refreshes the plan usage when the add hits the quota after a remove', async () => {
    mockAddSafesToSpace
      .mockResolvedValueOnce({
        error: { status: 403, data: { code: 'QUOTA_EXCEEDED', message: 'Plan limit reached' } },
      })
      .mockResolvedValueOnce({ data: {} })
    renderAtLimitWithOneWorkspaceSafe()
    swapAndSave()

    expect(await screen.findByText('Plan limit reached')).toBeInTheDocument()
    expect(mockRefreshSpaceEntitlements).toHaveBeenCalledWith(expect.anything(), '1')
  })

  it('offers a retry when the limit fails to load', () => {
    mockSafeLimit = { limit: undefined, isError: true }
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(mockRetryLimit).toHaveBeenCalled()
  })
})

describe('AddAccounts — manage trusted safes view switch', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockWalletValue = { address: '0xWallet' }
    mockAllOwned = {}
    mockIsAdmin = true
    mockSpaceSafes = []
    mockSpaceSafesLoading = false
  })

  it('switches to the manage view and back', () => {
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)

    // Starts on the picker
    expect(screen.getByText('Workspace accounts')).toBeInTheDocument()
    expect(screen.queryByTestId('manage-trusted-content')).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId('open-manage-trusted-safes'))

    expect(mockTrustedOpen).toHaveBeenCalled()
    expect(screen.getByTestId('manage-trusted-content')).toBeInTheDocument()
    expect(screen.getByText('Manage my account list')).toBeInTheDocument()

    // Header back returns to the picker without saving
    fireEvent.click(screen.getByTestId('manage-trusted-back'))
    expect(mockTrustedClose).toHaveBeenCalled()
    expect(screen.queryByTestId('manage-trusted-content')).not.toBeInTheDocument()
    expect(screen.getByTestId('add-accounts-safes-table')).toBeInTheDocument()
  })

  it('returns to the picker after saving in the manage view', () => {
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)

    fireEvent.click(screen.getByTestId('open-manage-trusted-safes'))
    fireEvent.click(screen.getByTestId('manage-content-save'))

    expect(screen.queryByTestId('manage-trusted-content')).not.toBeInTheDocument()
    expect(screen.getByTestId('add-accounts-safes-table')).toBeInTheDocument()
  })
})

describe('AddAccounts — admin guard on submit', () => {
  afterEach(() => {
    mockSpaceId = '1'
  })

  beforeEach(() => {
    jest.clearAllMocks()
    mockWalletValue = { address: '0xWallet' }
    mockAllOwned = {}
    mockIsAdmin = true
    mockSpaceSafes = []
    mockSpaceSafesLoading = false
  })

  it('blocks submission and shows an error when the user is not an admin', async () => {
    mockIsAdmin = false
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)

    const form = screen.getByTestId('add-accounts-button').closest('form')
    expect(form).not.toBeNull()
    fireEvent.submit(form!)

    expect(await screen.findByText('Only admins can add or remove Safe accounts in this Workspace')).toBeInTheDocument()
    expect(mockAddSafesToSpace).not.toHaveBeenCalled()
    expect(mockRemoveSafesFromSpace).not.toHaveBeenCalled()
  })

  it('blocks submission and sends nothing when no Workspace is selected', async () => {
    mockSpaceId = null
    mockSpaceSafes = [{ chainId: '1', address: OTHER_ADMIN_ADDRESS }]
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)

    fireEvent.click(screen.getByTestId(`uncheck-1:${OTHER_ADMIN_ADDRESS}`))
    fireEvent.submit(screen.getByTestId('add-accounts-button').closest('form')!)

    expect(await screen.findByText('No Workspace is selected. Reload the page and try again.')).toBeInTheDocument()
    expect(mockRemoveSafesFromSpace).not.toHaveBeenCalled()
  })

  it('disables the trigger button when the user is not an admin', () => {
    mockIsAdmin = false
    render(<AddAccounts />)
    expect(screen.getByTestId('add-space-account-button')).toBeDisabled()
  })

  it('enables the trigger button when the user is an admin', () => {
    mockIsAdmin = true
    render(<AddAccounts />)
    expect(screen.getByTestId('add-space-account-button')).not.toBeDisabled()
  })

  it('does not show the admin error and does not call mutations when an admin submits an empty form', async () => {
    mockIsAdmin = true
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)

    const form = screen.getByTestId('add-accounts-button').closest('form')
    expect(form).not.toBeNull()
    fireEvent.submit(form!)

    expect(screen.queryByText('Only admins can add or remove Safe accounts in this Workspace')).not.toBeInTheDocument()
    expect(mockAddSafesToSpace).not.toHaveBeenCalled()
    expect(mockRemoveSafesFromSpace).not.toHaveBeenCalled()
  })

  it('does not diff existing members as removals when the modal opens before space safes load', () => {
    // Cold cache: the modal opens (via the chooser) while the space-safes query is still in flight.
    mockSpaceSafesLoading = true
    mockSpaceSafes = []
    const { rerender } = render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)

    // The query resolves with an existing member. The reset must now seed it (pre-checked), so Save
    // sees no changes rather than treating the member as a removal (which would delete it on submit).
    mockSpaceSafesLoading = false
    mockSpaceSafes = [{ chainId: '1', address: TRUSTED_ADDRESS }]
    rerender(<AddAccounts externalOpen onExternalClose={() => {}} />)

    // Form is clean (nothing to add or remove) → Save disabled. If the empty seed had been finalized,
    // the member would diff as a removal and the button would be enabled.
    expect(screen.getByTestId('add-accounts-button')).toBeDisabled()
  })
})

describe('AddAccounts — naming step', () => {
  const selectTrusted = () => {
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)
    // The table is stubbed, so select through the form the same way a checkbox toggle would.
    const form = screen.getByTestId('add-accounts-button').closest('form')!
    return form
  }

  beforeEach(() => {
    jest.clearAllMocks()
    mockWalletValue = { address: '0xWallet' }
    mockAllOwned = {}
    mockIsAdmin = true
    mockSpaceSafes = []
    mockSpaceSafesLoading = false
    mockSpaceAddressBook = []
    mockAddressBookError = false
    mockEnteredName = 'Treasury'
    mockAddSafesToSpace.mockResolvedValue({ data: {} })
    mockUpsertWorkspaceNames.mockResolvedValue({})
  })

  it.each([
    ['empty', ''],
    ['too short to save', 'ab'],
  ])('keeps submit enabled but does not submit while a name is %s', async (_, name) => {
    mockEnteredName = name
    const form = selectTrusted()
    fireEvent.click(screen.getByTestId('add-accounts-safes-table'))
    fireEvent.submit(form)
    await screen.findByText('Name your Safe accounts')

    expect(screen.getByTestId('add-accounts-button')).not.toBeDisabled()
    fireEvent.submit(screen.getByTestId('add-accounts-button').closest('form')!)

    await waitFor(() => expect(mockUpsertWorkspaceNames).not.toHaveBeenCalled())
    expect(mockAddSafesToSpace).not.toHaveBeenCalled()
  })

  it('blocks submit while the address book could not be read', async () => {
    mockAddressBookError = true
    render(<AddAccounts externalOpen onExternalClose={() => {}} />, withTrusted)
    fireEvent.click(screen.getByTestId('add-accounts-safes-table'))

    await waitFor(() => expect(screen.getByTestId('add-accounts-button')).toBeDisabled())
    expect(mockAddSafesToSpace).not.toHaveBeenCalled()
  })

  it('opens the naming view instead of submitting when a selected Safe has no workspace name', async () => {
    const form = selectTrusted()
    fireEvent.click(screen.getByTestId('add-accounts-safes-table'))
    fireEvent.submit(form)

    expect(await screen.findByText('Name your Safe accounts')).toBeInTheDocument()
    expect(screen.getByTestId('name-accounts-fields')).toHaveAttribute('data-count', '1')
    expect(screen.queryByTestId('add-accounts-safes-table')).not.toBeInTheDocument()
    expect(mockAddSafesToSpace).not.toHaveBeenCalled()
  })

  it('sends the names with the Safes on submit from the naming view', async () => {
    const form = selectTrusted()
    fireEvent.click(screen.getByTestId('add-accounts-safes-table'))
    fireEvent.submit(form)
    await screen.findByText('Name your Safe accounts')

    fireEvent.submit(screen.getByTestId('add-accounts-button').closest('form')!)

    await waitFor(() =>
      expect(mockAddSafesToSpace).toHaveBeenCalledWith({
        spaceId: '1',
        createSpaceSafesDto: {
          safes: [{ chainId: '1', address: TRUSTED_ADDRESS }],
          addressBookItems: [{ address: TRUSTED_ADDRESS, name: 'Treasury', chainIds: ['1'] }],
        },
      }),
    )
    expect(mockUpsertWorkspaceNames).not.toHaveBeenCalled()
  })

  it('sends nothing when the names cannot be written', async () => {
    mockPrepareNames.mockReturnValueOnce({ error: 'Unavailable' })
    const form = selectTrusted()
    fireEvent.click(screen.getByTestId('add-accounts-safes-table'))
    fireEvent.submit(form)
    await screen.findByText('Name your Safe accounts')

    fireEvent.submit(screen.getByTestId('add-accounts-button').closest('form')!)

    expect(await screen.findByText('Unavailable')).toBeInTheDocument()
    expect(mockAddSafesToSpace).not.toHaveBeenCalled()
  })

  it('submits directly when the workspace already names the selected Safe', async () => {
    mockSpaceAddressBook = [{ address: TRUSTED_ADDRESS, name: 'Named', chainIds: ['1'] }]
    const form = selectTrusted()
    fireEvent.click(screen.getByTestId('add-accounts-safes-table'))
    fireEvent.submit(form)

    await waitFor(() => expect(mockAddSafesToSpace).toHaveBeenCalled())
    expect(screen.queryByText('Name your Safe accounts')).not.toBeInTheDocument()
  })

  it('surfaces a failed write and keeps the dialog on the naming view', async () => {
    mockAddSafesToSpace.mockResolvedValue({ error: { status: 500, data: { message: 'Forbidden' } } })
    const form = selectTrusted()
    fireEvent.click(screen.getByTestId('add-accounts-safes-table'))
    fireEvent.submit(form)
    await screen.findByText('Name your Safe accounts')

    fireEvent.submit(screen.getByTestId('add-accounts-button').closest('form')!)

    expect(await screen.findByText('Forbidden')).toBeInTheDocument()
    expect(screen.getByTestId('name-accounts-region')).toBeInTheDocument()
  })

  it('returns to the picker from the naming view', async () => {
    const form = selectTrusted()
    fireEvent.click(screen.getByTestId('add-accounts-safes-table'))
    fireEvent.submit(form)
    await screen.findByText('Name your Safe accounts')

    fireEvent.click(screen.getByTestId('name-accounts-back'))

    expect(screen.getByText('Workspace accounts')).toBeInTheDocument()
    expect(screen.getByTestId('add-accounts-safes-table')).toBeInTheDocument()
  })
})
