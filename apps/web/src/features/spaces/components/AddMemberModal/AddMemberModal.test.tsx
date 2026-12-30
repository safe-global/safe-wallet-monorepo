import type * as UseSpaceMembersModule from '../../public/hooks/useSpaceMembers'
import type * as RoutesModule from '@/config/routes'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import type { showNotification } from '@/store/notificationsSlice'
import AddMemberModal from './index'

const mockSpaceId = '11111111-1111-1111-1111-111111111111'
const mockDispatch = vi.fn()
const mockInviteMembers = vi.fn()
const mockUseAuthGetMeV1Query = vi.fn()
const mockUseUsersGetWithWalletsV1Query = vi.fn()
const mockUseAddressBook = vi.fn()

vi.mock('../../public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: () => mockSpaceId,
}))
vi.mock('../../public/hooks/useSpaceMembers', async () => {
  const actualUseSpaceMembers = await vi.importActual<typeof UseSpaceMembersModule>(
    '../../public/hooks/useSpaceMembers',
  )
  return {
    ...actualUseSpaceMembers,
    MemberRole: { MEMBER: 'MEMBER', ADMIN: 'ADMIN' },
  }
})
vi.mock('../../hooks/useAddressBookSearch', () => ({
  default: (contacts: { name: string; address: string }[], query: string) =>
    query
      ? contacts.filter(
          ({ name, address }) =>
            name.toLowerCase().includes(query.toLowerCase()) || address.toLowerCase().includes(query.toLowerCase()),
        )
      : contacts,
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/auth', () => ({
  useAuthGetMeV1Query: () => mockUseAuthGetMeV1Query(),
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/users', () => ({
  useUsersGetWithWalletsV1Query: () => mockUseUsersGetWithWalletsV1Query(),
}))

vi.mock('next/router', () => ({
  useRouter: () => ({ push: vi.fn(), pathname: '/spaces/members' }),
}))

vi.mock('@/store', () => ({
  useAppDispatch: () => mockDispatch,
  useAppSelector: () => true,
}))

vi.mock('@/store/authSlice', () => ({
  isAuthenticated: vi.fn(),
}))

vi.mock('@/hooks/useDarkMode', () => ({ useDarkMode: () => false }))

vi.mock('@/store/notificationsSlice', () => ({
  showNotification: (payload: Parameters<typeof showNotification>[0]) => ({ type: 'notifications/show', payload }),
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  cgwApi: {},
  useMembersInviteUserV1Mutation: () => [mockInviteMembers],
}))

vi.mock('@/hooks/useAddressBook', () => ({
  default: () => mockUseAddressBook(),
}))

vi.mock('@/hooks/useChains', () => ({
  default: () => ({ configs: [{ chainId: '1', chainName: 'Ethereum', shortName: 'eth' }] }),
}))

vi.mock('./MemberInfoForm', () => ({
  default: () => null,
}))

vi.mock('@/components/common/ModalDialog', () => ({
  default: ({ children, open }: { children: React.ReactNode; open: boolean }) => (open ? <div>{children}</div> : null),
}))

// Keep the real route map — transitive imports (e.g. utils/chains.ts) read other
// AppRoutes entries at module scope and crash on a narrow mock.
vi.mock('@/config/routes', async () => await vi.importActual<typeof RoutesModule>('@/config/routes'))

vi.mock('@/components/common/EthHashInfo', () => ({
  default: ({ name, address }: { name?: string; address: string }) => <div>{name ?? address}</div>,
}))

vi.mock('@/components/common/AddressInput/useNameResolver', () => ({
  default: () => ({ address: undefined, resolverError: undefined, resolving: false }),
}))

describe('AddMemberModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseAuthGetMeV1Query.mockReturnValue({ data: undefined })
    mockUseUsersGetWithWalletsV1Query.mockReturnValue({ currentData: undefined })
    mockUseAddressBook.mockReturnValue({})
  })

  it('submits email invites with the email field instead of address', async () => {
    mockInviteMembers.mockResolvedValue({
      data: [{ userId: 1, spaceId: mockSpaceId, name: 'invitee@example.com', role: 'MEMBER', status: 'INVITED' }],
    })

    render(<AddMemberModal onClose={vi.fn()} />)

    fireEvent.change(screen.getByTestId('member-invitee-identifier-input'), {
      target: { value: 'invitee@example.com' },
    })

    const submitButton = screen.getByTestId('add-member-modal-button')
    await waitFor(() => expect(submitButton).not.toBeDisabled())
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(mockInviteMembers).toHaveBeenCalledWith({
        spaceId: mockSpaceId,
        inviteUsersDto: {
          users: [{ type: 'email', email: 'invitee@example.com', role: 'MEMBER', name: '' }],
        },
      })
    })
  })

  it('limits the invitee identifier input to the allowed email max length', () => {
    render(<AddMemberModal onClose={vi.fn()} />)

    expect(screen.getByTestId('member-invitee-identifier-input')).toHaveAttribute('maxLength', '255')
  })

  it('shows an initials avatar for a valid email', async () => {
    render(<AddMemberModal onClose={vi.fn()} />)

    fireEvent.change(screen.getByTestId('member-invitee-identifier-input'), {
      target: { value: 'invitee@example.com' },
    })

    await waitFor(() => expect(screen.getByText('i')).toBeInTheDocument())
  })

  it('shows an error for an invalid invitee identifier', async () => {
    render(<AddMemberModal onClose={vi.fn()} />)

    fireEvent.change(screen.getByTestId('member-invitee-identifier-input'), {
      target: { value: 'not-a-wallet-or-email' },
    })

    await waitFor(() =>
      expect(screen.getByTestId('member-invitee-identifier-input')).toHaveAttribute('aria-invalid', 'true'),
    )
    expect(screen.getByTestId('add-member-modal-button')).toBeDisabled()
  })

  it("blocks inviting the authenticated user's email", async () => {
    mockUseAuthGetMeV1Query.mockReturnValue({
      data: { id: '1', authMethod: 'oidc', email: 'alice@example.com' },
    })

    render(<AddMemberModal onClose={vi.fn()} />)

    fireEvent.change(screen.getByTestId('member-invitee-identifier-input'), {
      target: { value: 'ALICE@example.com' },
    })

    await waitFor(() =>
      expect(screen.getByTestId('member-invitee-identifier-input')).toHaveAttribute('aria-invalid', 'true'),
    )
    expect(screen.getByTestId('add-member-modal-button')).toBeDisabled()
  })

  it("blocks inviting one of the authenticated user's wallets", async () => {
    mockUseUsersGetWithWalletsV1Query.mockReturnValue({
      currentData: {
        id: 1,
        wallets: [{ id: 1, address: '0x1234567890123456789012345678901234567890' }],
      },
    })

    render(<AddMemberModal onClose={vi.fn()} />)

    fireEvent.change(screen.getByTestId('member-invitee-identifier-input'), {
      target: { value: '0x1234567890123456789012345678901234567890' },
    })

    await waitFor(() =>
      expect(screen.getByTestId('member-invitee-identifier-input')).toHaveAttribute('aria-invalid', 'true'),
    )
    expect(screen.getByTestId('add-member-modal-button')).toBeDisabled()
  })

  it('keeps a typed address when the suggestion popup closes without a selection', async () => {
    const bookAddress = '0x1234567890123456789012345678901234567890'
    const typedAddress = '0x9999999999999999999999999999999999999999'

    mockUseAddressBook.mockReturnValue({ [bookAddress]: 'Alice' })

    render(<AddMemberModal onClose={vi.fn()} />)

    const input = screen.getByTestId('member-invitee-identifier-input')

    // Open the suggestion popup with a partial query, as a user typing a name would.
    fireEvent.change(input, { target: { value: 'Ali' } })
    fireEvent.click(await screen.findByLabelText('Toggle suggestions'))
    await screen.findByRole('option', { name: 'Alice' })

    // Completing a full address empties the suggestions, which closes the popup. The typed
    // address must survive that close instead of being reset as an abandoned filter query.
    fireEvent.change(input, { target: { value: typedAddress } })

    await waitFor(() => expect(screen.queryByRole('option')).not.toBeInTheDocument())
    expect(screen.getByTestId('member-invitee-identifier-input')).toHaveValue(typedAddress)

    const submitButton = screen.getByTestId('add-member-modal-button')
    await waitFor(() => expect(submitButton).not.toBeDisabled())
  })

  it('fills the address and name from an address book suggestion', async () => {
    const address = '0x1234567890123456789012345678901234567890'
    const name = 'Alice'

    mockUseAddressBook.mockReturnValue({ [address]: name })
    mockInviteMembers.mockResolvedValue({
      data: [{ userId: 1, spaceId: mockSpaceId, name, role: 'MEMBER', status: 'INVITED' }],
    })

    render(<AddMemberModal onClose={vi.fn()} />)

    fireEvent.change(screen.getByTestId('member-invitee-identifier-input'), {
      target: { value: 'Ali' },
    })
    // The Base UI combobox popup does not open on a synthetic change event — open it
    // via the suggestions toggle, as a pointer user would.
    fireEvent.click(await screen.findByLabelText('Toggle suggestions'))
    fireEvent.click(await screen.findByRole('option', { name }))

    expect(screen.getByTestId('member-invitee-identifier-input')).toHaveValue(address)

    const submitButton = screen.getByTestId('add-member-modal-button')
    await waitFor(() => expect(submitButton).not.toBeDisabled())
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(mockInviteMembers).toHaveBeenCalledWith({
        spaceId: mockSpaceId,
        inviteUsersDto: {
          users: [{ type: 'wallet', address, role: 'MEMBER', name }],
        },
      })
    })
  })
})
