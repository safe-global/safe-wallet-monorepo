import type * as ReactHookForm from 'react-hook-form'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import AcceptInviteDialog from '../AcceptInviteDialog'
import { spaceBuilder, spaceMemberBuilder } from '@/tests/builders/space'

const mockDispatch = vi.fn()
const mockAcceptInvite = vi.fn()

const mockSpace = spaceBuilder()
  .with({
    uuid: '11111111-1111-1111-1111-111111111111',
    members: [
      spaceMemberBuilder()
        .with({ user: { id: 1 }, name: 'Test User' })
        .build(),
    ],
  })
  .build()

// Cut the DialogActions -> CheckWallet -> safeCoreSDK -> chains.ts import chain (circular AppRoutes) in unit tests.
vi.mock('@/components/common/CheckWallet', () => ({
  default: ({ children }: { children: (ok: boolean) => unknown }) => children(true),
}))

vi.mock('@/store', () => ({
  useAppDispatch: () => mockDispatch,
  useAppSelector: vi.fn(() => true),
}))

vi.mock('@/store/authSlice', () => ({
  isAuthenticated: vi.fn(),
}))

vi.mock('@/hooks/useDarkMode', () => ({ useDarkMode: () => false }))

vi.mock('@/store/notificationsSlice', () => ({
  showNotification: (payload: unknown) => ({ type: 'notifications/show', payload }),
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  cgwApi: {},
  useMembersAcceptInviteV1Mutation: () => [mockAcceptInvite],
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/users', () => ({
  useUsersGetWithWalletsV1Query: () => ({ data: { id: 1 } }),
}))

vi.mock('next/router', () => ({
  useRouter: () => ({ push: vi.fn(), pathname: '/spaces' }),
}))

vi.mock('@/components/common/NameInput', async () => {
  const actualReactHookForm = await vi.importActual('react-hook-form')
  return {
    default: ({ name, label }: { name: string; label: string }) => {
      const { register } = (actualReactHookForm as typeof ReactHookForm).useFormContext()
      return <input aria-label={label} {...register(name, { required: true })} data-testid="name-input" />
    },
  }
})

vi.mock('@/components/common/ModalDialog', () => ({
  default: ({ children, open }: { children: React.ReactNode; open: boolean }) => (open ? <div>{children}</div> : null),
}))

vi.mock('@safe-global/views/components/common/ExternalLink', () => ({
  default: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

vi.mock('@/config/routes', () => ({
  AppRoutes: { spaces: { index: '/spaces' }, welcome: { spaces: '/welcome/spaces' } },
}))

describe('AcceptInviteDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('bubbles the backend error message when accepting the invite fails', async () => {
    mockAcceptInvite.mockResolvedValue({
      error: { status: 422, data: { message: 'Name contains invalid characters' } },
    })

    render(<AcceptInviteDialog space={mockSpace} onClose={vi.fn()} />)

    fireEvent.change(screen.getByTestId('name-input'), { target: { value: 'Test User' } })

    const submitButton = screen.getByTestId('confirm-accept-invite-button')
    await waitFor(() => expect(submitButton).not.toBeDisabled())
    fireEvent.click(submitButton)

    expect(await screen.findByText('Name contains invalid characters')).toBeInTheDocument()
  })

  it('falls back to a generic error when the backend provides no message', async () => {
    mockAcceptInvite.mockResolvedValue({ error: { status: 500, data: {} } })

    render(<AcceptInviteDialog space={mockSpace} onClose={vi.fn()} />)

    fireEvent.change(screen.getByTestId('name-input'), { target: { value: 'Test User' } })

    const submitButton = screen.getByTestId('confirm-accept-invite-button')
    await waitFor(() => expect(submitButton).not.toBeDisabled())
    fireEvent.click(submitButton)

    expect(await screen.findByText(/Something went wrong \(500\)/)).toBeInTheDocument()
  })
})
