import type * as UseSpaceMembersModule from '../../../public/hooks/useSpaceMembers'
import type * as ReactHookForm from 'react-hook-form'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import EditMemberDialog from '../EditMemberDialog'
import type { MemberDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'

const mockDispatch = vi.fn()
const mockUpdateAlias = vi.fn()
const mockUpdateRole = vi.fn()
const mockAdminCount = vi.fn(() => 2)
const mockIsAdmin = vi.fn(() => true)
const mockCurrentUser = vi.fn<(...args: []) => { id: number } | undefined>(() => ({ id: 1 }))

vi.mock('@/store', () => ({
  useAppDispatch: () => mockDispatch,
  useAppSelector: () => true,
}))

vi.mock('@/store/authSlice', () => ({
  isAuthenticated: () => true,
}))

vi.mock('@/hooks/useDarkMode', () => ({
  useDarkMode: () => false,
}))

vi.mock('@/store/notificationsSlice', () => ({
  showNotification: (payload: unknown) => ({ type: 'notifications/show', payload }),
}))

vi.mock('../../../public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: () => '42',
}))
vi.mock('../../../hooks/useIsLastActiveAdmin', async () => ({
  ...(await vi.importActual('../../../hooks/useIsLastActiveAdmin')),
  useAdminCount: () => mockAdminCount(),
}))
vi.mock('../../../public/hooks/useSpaceMembers', async () => {
  const actualUseSpaceMembers = await vi.importActual<typeof UseSpaceMembersModule>(
    '../../../public/hooks/useSpaceMembers',
  )
  return {
    ...actualUseSpaceMembers,
    useIsAdmin: () => mockIsAdmin(),
    isActiveAdmin: (member: { role: string; status: string }) => member.role === 'ADMIN' && member.status === 'ACTIVE',
    getMemberDisplayName: (member: { alias?: string | null; name: string }) => member.alias || member.name,
    sanitizeMemberAlias: (value: string) => value.trim(),
    MEMBER_ALIAS_MAX_LENGTH: 30,
  }
})

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  cgwApi: {},
  useMembersUpdateAliasV1Mutation: () => [mockUpdateAlias],
  useMembersUpdateRoleV1Mutation: () => [mockUpdateRole],
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/users', () => ({
  useUsersGetWithWalletsV1Query: () => ({ currentData: mockCurrentUser() }),
}))

vi.mock('@/components/common/ModalDialog', () => ({
  default: ({ children, open }: { children: React.ReactNode; open: boolean }) => (open ? <div>{children}</div> : null),
}))

vi.mock('@/components/tx/ErrorMessage', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div role="alert">{children}</div>,
}))

// Lightweight stand-in for MemberInfoForm exposing the name/role fields it registers.
vi.mock('../../AddMemberModal/MemberInfoForm', async () => {
  const actualReactHookForm = await vi.importActual('react-hook-form')
  return {
    default: function MemberInfoForm({ disableName, disableRole }: { disableName?: boolean; disableRole?: boolean }) {
      const { register } = (actualReactHookForm as typeof ReactHookForm).useFormContext()
      return (
        <>
          <input aria-label="Name" disabled={disableName} {...register('name')} />
          <select aria-label="Role" disabled={disableRole} {...register('role')}>
            <option value="ADMIN">Admin</option>
            <option value="MEMBER">Member</option>
          </select>
        </>
      )
    },
  }
})

const member: MemberDto = {
  id: 1,
  name: 'Alice',
  role: 'MEMBER',
  status: 'ACTIVE',
  invitedBy: null,
  createdAt: '',
  updatedAt: '',
  user: { id: 1, status: 'ACTIVE', email: null, address: null },
}

const submit = async () => {
  const submitButton = screen.getByRole('button', { name: 'Update' })
  await waitFor(() => expect(submitButton).not.toBeDisabled())
  fireEvent.click(submitButton)
}

const changeRoleAndSubmit = async () => {
  fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'ADMIN' } })
  await submit()
}

const changeNameAndSubmit = async (name: string) => {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: name } })
  await submit()
}

describe('EditMemberDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockAdminCount.mockReturnValue(2)
    mockIsAdmin.mockReturnValue(true)
    mockCurrentUser.mockReturnValue({ id: 1 })
    mockUpdateAlias.mockResolvedValue({})
    mockUpdateRole.mockResolvedValue({})
  })

  it('updates the alias when the current user renames themselves', async () => {
    render(<EditMemberDialog member={member} handleClose={vi.fn()} />)
    await changeNameAndSubmit('Alice Admin')

    await waitFor(() =>
      expect(mockUpdateAlias).toHaveBeenCalledWith({
        spaceId: '42',
        updateMemberAliasDto: { alias: 'Alice Admin' },
      }),
    )
    expect(mockUpdateRole).not.toHaveBeenCalled()
    expect(mockDispatch).toHaveBeenCalledWith(
      expect.objectContaining({ payload: expect.objectContaining({ message: 'Your name was updated' }) }),
    )
  })

  it('prefills the alias over the member name', () => {
    render(<EditMemberDialog member={{ ...member, alias: 'Ali' }} handleClose={vi.fn()} />)

    expect(screen.getByLabelText('Name')).toHaveValue('Ali')
  })

  it('disables the name field for members other than the current user', () => {
    mockCurrentUser.mockReturnValue({ id: 999 })

    render(<EditMemberDialog member={member} handleClose={vi.fn()} />)

    expect(screen.getByLabelText('Name')).toBeDisabled()
  })

  it('locks the role for the last active admin but still allows renaming', async () => {
    mockAdminCount.mockReturnValue(1)

    render(<EditMemberDialog member={{ ...member, role: 'ADMIN' }} handleClose={vi.fn()} />)

    expect(screen.getByLabelText('Role')).toBeDisabled()

    await changeNameAndSubmit('Solo Admin')
    await waitFor(() => expect(mockUpdateAlias).toHaveBeenCalled())
    expect(mockUpdateRole).not.toHaveBeenCalled()
  })

  it('disables the role for non-admin users but still allows renaming themselves', async () => {
    mockIsAdmin.mockReturnValue(false)

    render(<EditMemberDialog member={member} handleClose={vi.fn()} />)

    expect(screen.getByLabelText('Role')).toBeDisabled()

    await changeNameAndSubmit('Alice Renamed')
    await waitFor(() => expect(mockUpdateAlias).toHaveBeenCalled())
    expect(mockUpdateRole).not.toHaveBeenCalled()
  })

  it('updates the role and bubbles the backend error message when it fails', async () => {
    mockUpdateRole.mockResolvedValue({ error: { status: 422, data: { message: 'Role change not allowed' } } })

    render(<EditMemberDialog member={member} handleClose={vi.fn()} />)
    await changeRoleAndSubmit()

    expect(await screen.findByText('Role change not allowed')).toBeInTheDocument()
    expect(mockUpdateRole).toHaveBeenCalled()
  })

  it('capitalizes the role in the success toast', async () => {
    render(<EditMemberDialog member={member} handleClose={vi.fn()} />)
    await changeRoleAndSubmit()

    await waitFor(() =>
      expect(mockDispatch).toHaveBeenCalledWith(
        expect.objectContaining({ payload: expect.objectContaining({ message: 'Updated role of Alice to Admin' }) }),
      ),
    )
  })

  it('falls back to a generic error when the backend provides no message', async () => {
    mockUpdateRole.mockResolvedValue({ error: { status: 500, data: {} } })

    render(<EditMemberDialog member={member} handleClose={vi.fn()} />)
    await changeRoleAndSubmit()

    expect(await screen.findByText(/Something went wrong \(500\)/)).toBeInTheDocument()
  })
})
