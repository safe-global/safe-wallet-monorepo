import type * as ReactHookForm from 'react-hook-form'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { spaceAddressBookTagBuilder } from '@/tests/builders/space'
import EditContactDialog from '../EditContactDialog'
import type { SpaceAddressBookItemDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'

const mockDispatch = vi.fn()
const mockUpsertAddressBook = vi.fn()

vi.mock('@/store', () => ({
  useAppDispatch: () => mockDispatch,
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
vi.mock('../../../public/hooks/useWorkspaceAddressBookLabel', () => ({
  useWorkspaceAddressBookLabel: () => 'Acme address book',
}))

vi.mock('@/services/analytics', () => ({
  trackEvent: vi.fn(),
}))

vi.mock('@/services/analytics/events/spaces', () => ({
  SPACE_EVENTS: { EDIT_ADDRESS_SUBMIT: { action: 'Edit address submit', category: 'spaces' } },
}))

const mockCreateTag = vi.fn()
vi.mock('../../SpaceAddressBookV2/useTagActions', () => ({
  default: () => ({
    tagActions: { onCreate: mockCreateTag, onRename: vi.fn(), onDelete: vi.fn() },
  }),
}))

vi.mock('@/hooks/useChains', () => ({
  default: () => ({ configs: [{ chainId: '1', chainName: 'Ethereum' }] }),
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  cgwApi: {},
  useAddressBooksUpsertAddressBookItemsV1Mutation: () => [mockUpsertAddressBook],
}))

vi.mock('@/components/common/ModalDialog', () => ({
  default: ({ children, open }: { children: React.ReactNode; open: boolean }) => (open ? <div>{children}</div> : null),
}))

vi.mock('@/components/common/AddressInputReadOnly', () => ({
  default: () => <div data-testid="address-readonly" />,
}))

vi.mock('@/components/common/NameInput', async () => {
  const actualReactHookForm = await vi.importActual('react-hook-form')
  return {
    default: ({ name, label }: { name: string; label: string }) => {
      const { register } = (actualReactHookForm as typeof ReactHookForm).useFormContext()
      return <input aria-label={label} {...register(name, { required: true })} />
    },
  }
})

vi.mock('@/components/common/NetworkSelector/NetworkMultiSelectorInput', () => ({
  default: () => <div data-testid="network-selector" />,
}))

const entry: SpaceAddressBookItemDto = {
  name: 'Alice',
  address: '0xabc',
  chainIds: ['1'],
  tagIds: [1],
  createdBy: '0xabc',
  createdByUserId: 1,
  lastUpdatedBy: '0xabc',
  lastUpdatedByUserId: 1,
  createdAt: '',
  updatedAt: '',
}

const submitForm = async () => {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Alice Updated' } })
  const submitButton = screen.getByRole('button', { name: 'Save' })
  await waitFor(() => expect(submitButton).not.toBeDisabled())
  fireEvent.click(submitButton)
}

describe('EditContactDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('bubbles the backend error message from result.error', async () => {
    mockUpsertAddressBook.mockResolvedValue({
      error: { status: 422, data: { message: 'Name contains invalid characters' } },
    })

    render(<EditContactDialog entry={entry} onClose={vi.fn()} />)
    await submitForm()

    expect(await screen.findByText('Name contains invalid characters')).toBeInTheDocument()
  })

  it('bubbles the backend error message when the mutation throws', async () => {
    mockUpsertAddressBook.mockRejectedValue({ status: 422, data: { message: 'Invalid characters in name' } })

    render(<EditContactDialog entry={entry} onClose={vi.fn()} />)
    await submitForm()

    expect(await screen.findByText('Invalid characters in name')).toBeInTheDocument()
  })

  it('falls back to a generic error when the backend provides no message', async () => {
    mockUpsertAddressBook.mockResolvedValue({ error: { status: 500, data: {} } })

    render(<EditContactDialog entry={entry} onClose={vi.fn()} />)
    await submitForm()

    expect(await screen.findByText(/Something went wrong \(500\)/)).toBeInTheDocument()
  })

  it('dispatches a workspace-labeled "updated" notification on success', async () => {
    mockUpsertAddressBook.mockResolvedValue({ data: {} })

    render(<EditContactDialog entry={entry} onClose={vi.fn()} />)
    await submitForm()

    await waitFor(() =>
      expect(mockDispatch).toHaveBeenCalledWith({
        type: 'notifications/show',
        payload: expect.objectContaining({
          message: 'Contact updated in Acme address book',
          variant: 'success',
        }),
      }),
    )
  })

  it('treats a name that sanitizes back to the saved name as unchanged', async () => {
    render(<EditContactDialog entry={entry} onClose={vi.fn()} />)

    const nameInput = screen.getByLabelText('Name')
    const submitButton = screen.getByRole('button', { name: 'Save' })

    fireEvent.change(nameInput, { target: { value: 'Bob' } })
    await waitFor(() => expect(submitButton).not.toBeDisabled())

    fireEvent.change(nameInput, { target: { value: 'Alice ' } })
    await waitFor(() => expect(submitButton).toBeDisabled())

    fireEvent.click(submitButton)
    expect(mockUpsertAddressBook).not.toHaveBeenCalled()
  })

  describe('tags', () => {
    const vendor = spaceAddressBookTagBuilder().with({ id: 1, name: 'Vendor' }).build()
    const internal = spaceAddressBookTagBuilder().with({ id: 2, name: 'Internal' }).build()

    const sentItem = () => mockUpsertAddressBook.mock.lastCall?.[0].upsertAddressBookItemsDto.items[0]

    it('has no Tags field and sends no tags outside the v2 address book', async () => {
      mockUpsertAddressBook.mockResolvedValue({ data: {} })
      render(<EditContactDialog entry={entry} onClose={vi.fn()} />)

      expect(screen.queryByTestId('tag-picker')).not.toBeInTheDocument()
      await submitForm()

      await waitFor(() => expect(mockUpsertAddressBook).toHaveBeenCalled())
      expect(sentItem()).not.toHaveProperty('tags')
    })

    it('opens outside the v2 address book when the backend sends no tagIds', () => {
      const { tagIds: _tagIds, ...withoutTagIds } = entry

      render(<EditContactDialog entry={withoutTagIds as SpaceAddressBookItemDto} onClose={vi.fn()} />)

      expect(screen.getByLabelText('Name')).toHaveValue(entry.name)
    })

    it('leaves the tags alone when only the name changes', async () => {
      mockUpsertAddressBook.mockResolvedValue({ data: {} })
      render(<EditContactDialog entry={entry} onClose={vi.fn()} workspaceTags={[vendor, internal]} />)

      expect(screen.getByTestId('tag-chip')).toHaveTextContent('Vendor')
      await submitForm()

      await waitFor(() => expect(mockUpsertAddressBook).toHaveBeenCalled())
      expect(sentItem()).not.toHaveProperty('tags')
    })

    it('sends the full set of tags once they change', async () => {
      mockUpsertAddressBook.mockResolvedValue({ data: {} })
      render(<EditContactDialog entry={entry} onClose={vi.fn()} workspaceTags={[vendor, internal]} />)

      await userEvent.click(screen.getByTestId('tag-picker'))
      await waitFor(() => expect(screen.getByRole('listbox', { name: 'Tags' })).toBeInTheDocument())
      await userEvent.click(screen.getByRole('option', { name: /Internal/ }))
      await userEvent.keyboard('{Escape}')
      const submitButton = screen.getByRole('button', { name: 'Save' })
      await waitFor(() => expect(submitButton).not.toBeDisabled())
      fireEvent.click(submitButton)

      await waitFor(() => expect(mockUpsertAddressBook).toHaveBeenCalled())
      expect(sentItem()).toEqual(expect.objectContaining({ tags: ['Vendor', 'Internal'] }))
    })

    it('sends no tags once the last one is removed', async () => {
      mockUpsertAddressBook.mockResolvedValue({ data: {} })
      render(<EditContactDialog entry={entry} onClose={vi.fn()} workspaceTags={[vendor, internal]} />)

      await userEvent.click(screen.getByTestId('tag-picker'))
      await waitFor(() => expect(screen.getByRole('listbox', { name: 'Tags' })).toBeInTheDocument())
      await userEvent.click(screen.getByRole('option', { name: /Vendor/ }))
      await userEvent.keyboard('{Escape}')
      const submitButton = screen.getByRole('button', { name: 'Save' })
      await waitFor(() => expect(submitButton).not.toBeDisabled())
      fireEvent.click(submitButton)

      await waitFor(() => expect(mockUpsertAddressBook).toHaveBeenCalled())
      expect(sentItem()).toEqual(expect.objectContaining({ tags: [] }))
    })
  })
})
