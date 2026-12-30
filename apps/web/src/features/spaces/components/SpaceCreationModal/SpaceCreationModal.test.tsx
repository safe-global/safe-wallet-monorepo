import type * as ReactHookForm from 'react-hook-form'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import SpaceCreationModal from './index'

const mockPush = vi.fn()
const mockDispatch = vi.fn()
const mockCreateSpaceWithUser = vi.fn()

// Cut the DialogActions -> CheckWallet -> safeCoreSDK -> chains.ts import chain (circular AppRoutes) in unit tests.
vi.mock('@/components/common/CheckWallet', () => ({
  default: ({ children }: { children: (ok: boolean) => unknown }) => children(true),
}))

vi.mock('next/router', () => ({
  useRouter: () => ({ push: mockPush }),
}))

vi.mock('@/store', () => ({
  useAppDispatch: () => mockDispatch,
}))

vi.mock('@/hooks/useDarkMode', () => ({ useDarkMode: () => false }))

vi.mock('@/store/notificationsSlice', () => ({
  showNotification: (payload: unknown) => ({ type: 'notifications/show', payload }),
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  cgwApi: {},
  useSpacesCreateV1Mutation: () => [mockCreateSpaceWithUser],
}))

vi.mock('@/components/common/NameInput', async () => {
  const actualReactHookForm = await vi.importActual('react-hook-form')
  return {
    default: ({ name, label }: { name: string; label: string }) => {
      const rhf = actualReactHookForm as typeof ReactHookForm
      const { register } = rhf.useFormContext()
      return <input aria-label={label} {...register(name, { required: true })} data-testid="space-name-input" />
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
  AppRoutes: { spaces: { index: '/spaces' } },
}))

describe('SpaceCreationModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('opens the new Workspace after successful creation', async () => {
    mockCreateSpaceWithUser.mockResolvedValue({
      data: { id: 99, uuid: '11111111-1111-1111-1111-111111111111', name: 'My Space' },
    })

    render(<SpaceCreationModal onClose={vi.fn()} />)

    fireEvent.change(screen.getByTestId('space-name-input'), { target: { value: 'My Space' } })

    const submitButton = screen.getByTestId('create-space-modal-button')
    await waitFor(() => {
      expect(submitButton).not.toBeDisabled()
    })
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/spaces',
        query: { spaceId: '11111111-1111-1111-1111-111111111111' },
      })
    })
  })

  it('does not open a Workspace when the API returns an error', async () => {
    mockCreateSpaceWithUser.mockResolvedValue({ error: { status: 500 } })

    render(<SpaceCreationModal onClose={vi.fn()} />)

    fireEvent.change(screen.getByTestId('space-name-input'), { target: { value: 'My Space' } })

    const submitButton = screen.getByTestId('create-space-modal-button')
    await waitFor(() => {
      expect(submitButton).not.toBeDisabled()
    })
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(mockCreateSpaceWithUser).toHaveBeenCalled()
    })
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('surfaces the backend error message when creation fails', async () => {
    mockCreateSpaceWithUser.mockResolvedValue({ error: { status: 422, data: { message: 'Name already taken' } } })

    render(<SpaceCreationModal onClose={vi.fn()} />)

    fireEvent.change(screen.getByTestId('space-name-input'), { target: { value: 'My Space' } })

    const submitButton = screen.getByTestId('create-space-modal-button')
    await waitFor(() => {
      expect(submitButton).not.toBeDisabled()
    })
    fireEvent.click(submitButton)

    expect(await screen.findByText('Name already taken')).toBeInTheDocument()
  })

  it('falls back to a generic message when the backend provides no error message', async () => {
    mockCreateSpaceWithUser.mockResolvedValue({ error: { status: 500, data: {} } })

    render(<SpaceCreationModal onClose={vi.fn()} />)

    fireEvent.change(screen.getByTestId('space-name-input'), { target: { value: 'My Space' } })

    const submitButton = screen.getByTestId('create-space-modal-button')
    await waitFor(() => {
      expect(submitButton).not.toBeDisabled()
    })
    fireEvent.click(submitButton)

    expect(await screen.findByText(/Something went wrong \(500\)/)).toBeInTheDocument()
  })
})
