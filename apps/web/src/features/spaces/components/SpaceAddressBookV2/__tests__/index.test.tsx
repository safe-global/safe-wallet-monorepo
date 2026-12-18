import { faker } from '@faker-js/faker'
import userEvent from '@testing-library/user-event'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { useAddressBookRequestsState } from '../../../hooks/useGetAddressBookRequests'
import { useCurrentSpaceId } from '../../../public/hooks/useCurrentSpaceId'
import { useIsAdmin, useIsInvited } from '../../../public/hooks/useSpaceMembers'
import { useMemberNameResolver } from '../../../public/hooks/useMemberNameResolver'
import { useSpaceAddressBookState } from '../../../public/hooks/useGetSpaceAddressBook'
import { useCurrentChain, useHasFeature } from '@/hooks/useChains'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import { Builder } from '@/tests/Builder'
import { chainBuilder } from '@/tests/builders/chains'
import {
  buildSpaceAddressBookTags,
  spaceAddressBookItemBuilder,
  spaceAddressBookRequestBuilder,
  spaceAddressBookTagBuilder,
} from '@/tests/builders/space'
import { getStoreInstance } from '@/store'
import type * as Store from '@/store'
import type * as AddressBookSlice from '@/store/addressBookSlice'
import { act, render, screen, waitFor, within } from '@/tests/test-utils'
import { removeAddressBookEntry, type AddressBookState } from '@/store/addressBookSlice'
import { useWorkspaceSigners, type WorkspaceSigner } from '../../../hooks/useWorkspaceSigners'
import { useAddressBookRequestActions } from '../../../hooks/useAddressBookRequestActions'
import SpaceAddressBookV2 from '../index'

const SPACE_ID = '7'

const mockIsMobile = jest.fn(() => false)
jest.mock('@safe-global/views/hooks/use-mobile', () => ({ useIsMobile: () => mockIsMobile() }))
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
  useIsAdmin: jest.fn(),
  useIsInvited: jest.fn(),
}))
jest.mock('../../../public/hooks/useGetSpaceAddressBook', () => ({
  ...jest.requireActual('../../../public/hooks/useGetSpaceAddressBook'),
  useSpaceAddressBookState: jest.fn(),
}))
jest.mock('../../../hooks/useGetAddressBookRequests', () => ({
  ...jest.requireActual('../../../hooks/useGetAddressBookRequests'),
  useAddressBookRequestsState: jest.fn(),
}))
jest.mock('../../../public/hooks/useMemberNameResolver', () => ({
  useMemberNameResolver: jest.fn(),
}))
jest.mock('../../../public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: jest.fn(() => SPACE_ID),
}))
jest.mock('../../../public/hooks/useUpsertWorkspaceSafeName', () => ({
  ...jest.requireActual('../../../public/hooks/useUpsertWorkspaceSafeName'),
  useUpsertWorkspaceSafeNames: jest.fn(() => jest.fn()),
}))
jest.mock('../../../public/hooks/useWorkspaceAddressBookLabel', () => ({
  useWorkspaceAddressBookLabel: jest.fn(() => 'Workspace address book'),
}))
jest.mock('../../../hooks/useWorkspaceSigners', () => ({ useWorkspaceSigners: jest.fn() }))
jest.mock('../../../hooks/useAddressBookRequestActions', () => ({ useAddressBookRequestActions: jest.fn() }))
jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: jest.fn(() => ({ configs: [] })),
  useCurrentChain: jest.fn(),
  useHasFeature: jest.fn(),
}))
const mockTrackEvent = jest.fn()
jest.mock('@/services/analytics', () => ({
  ...jest.requireActual('@/services/analytics'),
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}))
jest.mock('@safe-global/views/components/common/Identicon', () => {
  const Identicon = () => <span data-testid="identicon" />
  return Identicon
})
jest.mock('../../InviteBanner/PreviewInvite', () => {
  const PreviewInvite = () => <div>Invite preview</div>
  return PreviewInvite
})
jest.mock('../../SpaceAddressBook/AddContact', () => {
  const AddContact = ({ label, onTagLimitReached }: { label?: string; onTagLimitReached?: () => void }) => (
    <>
      <button>{label}</button>
      <button onClick={onTagLimitReached}>Add contact tag limit</button>
    </>
  )
  return AddContact
})
jest.mock('../ImportWorkspaceCsv', () => {
  const ImportWorkspaceCsv = () => <button>Import</button>
  return ImportWorkspaceCsv
})
jest.mock('../../SpaceAddressBook/AddLocalContact', () => {
  const AddLocalContact = () => <button>Add local contact</button>
  return AddLocalContact
})
jest.mock('../../SpaceAddressBook/EditContactDialog', () => {
  const EditContactDialog = ({
    entry,
    onTagLimitReached,
  }: {
    entry: { name: string }
    onTagLimitReached?: () => void
  }) => (
    <div role="dialog">
      Editing {entry.name}
      <button onClick={onTagLimitReached}>Edit contact tag limit</button>
    </div>
  )
  return EditContactDialog
})
const mockSaveContactTags = jest.fn()
const mockRenameTag = jest.fn()
const mockDeleteTag = jest.fn()
const mockCreateTag = jest.fn()
jest.mock('../useTagActions', () => ({
  __esModule: true,
  default: () => ({
    saveContactTags: mockSaveContactTags,
    isSavingContactTags: false,
    tagActions: { onCreate: mockCreateTag, onRename: mockRenameTag, onDelete: mockDeleteTag },
  }),
}))
jest.mock('../../SpaceAddressBook/DeleteContactDialog', () => {
  const DeleteContactDialog = ({ name, networks }: { name: string; networks: string[] }) => (
    <div role="dialog">
      Deleting {name} on {networks.join(',')}
    </div>
  )
  return DeleteContactDialog
})
jest.mock('../../SpaceAddressBook/AddToWorkspaceButton', () => {
  const AddToWorkspaceButton = ({ name, chainIds }: { name: string; chainIds: string[] }) => (
    <button>
      Add {name} to Workspace on {chainIds.join(',')}
    </button>
  )
  return AddToWorkspaceButton
})
jest.mock('../../SpaceAddressBook/RequestToAddButton', () => {
  const RequestToAddButton = ({ name, alreadyRequested }: { name: string; alreadyRequested?: boolean }) => (
    <button>{alreadyRequested ? `${name} requested` : `Request ${name}`}</button>
  )
  return RequestToAddButton
})
jest.mock('@/components/address-book/EntryDialog', () => {
  const { useAppDispatch } = jest.requireActual<typeof Store>('@/store')
  const { upsertAddressBookEntries } = jest.requireActual<typeof AddressBookSlice>('@/store/addressBookSlice')
  const EntryDialog = ({
    handleClose,
    defaultValues,
    chainIds,
  }: {
    handleClose: () => void
    defaultValues: { name: string; address: string }
    chainIds: string[]
  }) => {
    const dispatch = useAppDispatch()
    const save = () => {
      dispatch(upsertAddressBookEntries({ chainIds, address: defaultValues.address, name: 'Renamed' }))
      handleClose()
    }
    return (
      <div role="dialog">
        Editing local {defaultValues.name} on {chainIds.join(',')}
        <button onClick={save}>Save</button>
        <button onClick={handleClose}>Cancel</button>
      </div>
    )
  }
  return EntryDialog
})

const SETTLED = { isLoading: false, isError: false }

const EXPLORER = 'https://explorer.test/address/'
const currentChain = chainBuilder()
  .with({ blockExplorerUriTemplate: { address: `${EXPLORER}{{address}}`, txHash: '', api: '' } })
  .build()

const mockWorkspaceBook = (state: Partial<ReturnType<typeof useSpaceAddressBookState>> = {}) => {
  const refetch = jest.fn()
  ;(useSpaceAddressBookState as jest.Mock).mockReturnValue({ items: [], tags: [], ...SETTLED, refetch, ...state })
  return refetch
}

const mockRequests = (state: Partial<ReturnType<typeof useAddressBookRequestsState>> = {}) => {
  ;(useAddressBookRequestsState as jest.Mock).mockReturnValue({ items: [], ...SETTLED, refetch: jest.fn(), ...state })
}

const mockRequestActions = () => {
  const actions = { approve: jest.fn(), reject: jest.fn(), reviewingId: null }
  ;(useAddressBookRequestActions as jest.Mock).mockReturnValue(actions)
  return actions
}

const mockSigners = (state: Partial<ReturnType<typeof useWorkspaceSigners>> = {}) => {
  ;(useWorkspaceSigners as jest.Mock).mockReturnValue({ signers: [], ...SETTLED, refetch: jest.fn(), ...state })
}

const signerBuilder = () =>
  Builder.new<WorkspaceSigner>().with({
    address: checksumAddress(faker.finance.ethereumAddress()),
    chainIds: ['1'],
    safes: [{ address: checksumAddress(faker.finance.ethereumAddress()), name: faker.company.name(), position: 1 }],
  })

const mockRole = (role: 'admin' | 'member' | 'invited') => {
  ;(useIsAdmin as jest.Mock).mockReturnValue(role === 'admin')
  ;(useIsInvited as jest.Mock).mockReturnValue(role === 'invited')
}

const mockPrivateAddressBook = (enabled: boolean) =>
  (useHasFeature as jest.Mock).mockImplementation((feature: FEATURES) =>
    feature === FEATURES.PRIVATE_ADDRESS_BOOK ? enabled : false,
  )

const renderAddressBook = (localBook: AddressBookState = {}) =>
  render(<SpaceAddressBookV2 />, { initialReduxState: { addressBook: localBook } })

const rowOf = (name: string) => {
  const row = screen.getAllByTestId('table-row').find((tableRow) => within(tableRow).queryByText(name))
  if (!row) {
    throw new Error(`No row for ${name}`)
  }
  return row
}

const openRowMenu = async (name: string) => {
  await userEvent.click(screen.getByRole('button', { name: `Actions for ${name}` }))
  await waitFor(() => expect(screen.getByRole('menu')).toBeInTheDocument())
}

const localBook = () => getStoreInstance().getState().addressBook

const openLocalTab = () => userEvent.click(screen.getByRole('tab', { name: /^Local contacts/ }))

describe('SpaceAddressBookV2', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    window.localStorage.clear()
    mockIsMobile.mockReturnValue(false)
    mockRole('admin')
    mockPrivateAddressBook(true)
    mockWorkspaceBook()
    mockRequests()
    mockRequestActions()
    mockSigners()
    ;(useMemberNameResolver as jest.Mock).mockReturnValue(() => undefined)
    ;(useCurrentSpaceId as jest.Mock).mockReturnValue(SPACE_ID)
    ;(useCurrentChain as jest.Mock).mockReturnValue(currentChain)
  })

  describe('workspace contacts', () => {
    it('shows the loading state while the book loads', () => {
      mockWorkspaceBook({ isLoading: true })

      renderAddressBook()

      expect(screen.getByTestId('address-book-loading')).toBeInTheDocument()
    })

    it('reloads the book after it failed to load', async () => {
      const refetch = mockWorkspaceBook({ isError: true })

      renderAddressBook()
      await userEvent.click(within(screen.getByTestId('address-book-error')).getByRole('button', { name: 'Reload' }))

      expect(refetch).toHaveBeenCalledTimes(1)
    })

    it('lists every contact with its full address and who added it', () => {
      const treasury = spaceAddressBookItemBuilder().with({ name: 'Treasury', createdByUserId: 3 }).build()
      mockWorkspaceBook({ items: [treasury, spaceAddressBookItemBuilder().with({ name: 'Payroll' }).build()] })
      ;(useMemberNameResolver as jest.Mock).mockReturnValue((userId?: number) =>
        userId === 3 ? 'Maya Chen' : undefined,
      )

      renderAddressBook()

      expect(screen.getByRole('tab', { name: 'Workspace contacts (2)' })).toBeInTheDocument()
      expect(within(rowOf('Treasury')).getByTestId('grouped-address')).toHaveTextContent(treasury.address)
      expect(within(rowOf('Treasury')).getByText('Maya Chen')).toBeInTheDocument()
    })

    it("links each contact to the current chain's explorer", () => {
      const treasury = spaceAddressBookItemBuilder().with({ name: 'Treasury' }).build()
      mockWorkspaceBook({ items: [treasury] })

      renderAddressBook()

      expect(within(rowOf('Treasury')).getByRole('link')).toHaveAttribute('href', `${EXPLORER}${treasury.address}`)
    })

    it('gives admins Import, Export, Add contact and the row menu', () => {
      mockWorkspaceBook({ items: [spaceAddressBookItemBuilder().with({ name: 'Treasury' }).build()] })

      renderAddressBook()

      const csvGroup = screen.getByRole('group', { name: 'Import and export' })
      expect(within(csvGroup).getByRole('button', { name: 'Import' })).toBeInTheDocument()
      expect(within(csvGroup).getByRole('button', { name: 'Export' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Add contact' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Actions for Treasury' })).toBeInTheDocument()
    })

    it('gives members Export and a row menu with only Edit tags', async () => {
      mockRole('member')
      mockWorkspaceBook({ items: [spaceAddressBookItemBuilder().with({ name: 'Treasury' }).build()] })

      renderAddressBook()

      expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Import' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Add contact' })).not.toBeInTheDocument()

      await openRowMenu('Treasury')

      expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Edit tags'])
    })

    it('gives an invited person no actions', () => {
      mockRole('invited')
      mockWorkspaceBook({ items: [spaceAddressBookItemBuilder().with({ name: 'Treasury' }).build()] })

      renderAddressBook()

      expect(screen.queryByRole('button', { name: 'Export' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Import' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Add contact' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Actions for Treasury' })).not.toBeInTheDocument()
    })

    it('shows the invite preview to invitees only', () => {
      mockRole('invited')

      renderAddressBook()

      expect(screen.getByText('Invite preview')).toBeInTheDocument()
    })

    it('opens the edit dialog for the row contact', async () => {
      mockWorkspaceBook({ items: [spaceAddressBookItemBuilder().with({ name: 'Treasury' }).build()] })

      renderAddressBook()
      await openRowMenu('Treasury')
      await userEvent.click(screen.getByRole('menuitem', { name: 'Edit contact' }))

      expect(screen.getByRole('dialog')).toHaveTextContent('Editing Treasury')
    })

    it('opens the delete dialog with every chain of the contact', async () => {
      mockWorkspaceBook({
        items: [
          spaceAddressBookItemBuilder()
            .with({ name: 'Treasury', chainIds: ['1', '100'] })
            .build(),
        ],
      })

      renderAddressBook()
      await openRowMenu('Treasury')
      await userEvent.click(screen.getByRole('menuitem', { name: 'Delete contact' }))

      expect(screen.getByRole('dialog')).toHaveTextContent('Deleting Treasury on 1,100')
    })

    it('narrows the list to the contacts matching the search', async () => {
      mockWorkspaceBook({
        items: [
          spaceAddressBookItemBuilder().with({ name: 'Treasury' }).build(),
          spaceAddressBookItemBuilder().with({ name: 'Payroll' }).build(),
        ],
      })

      renderAddressBook()
      await userEvent.type(screen.getByRole('searchbox'), 'payr')

      expect(screen.getAllByTestId('table-row')).toHaveLength(1)
      expect(rowOf('Payroll')).toBeInTheDocument()
    })

    it('offers to clear a search that matches nothing', async () => {
      mockWorkspaceBook({ items: [spaceAddressBookItemBuilder().with({ name: 'Treasury' }).build()] })

      renderAddressBook()
      await userEvent.type(screen.getByRole('searchbox'), 'nothing like it')
      await userEvent.click(within(screen.getByTestId('address-book-no-results')).getByRole('button'))

      expect(rowOf('Treasury')).toBeInTheDocument()
    })

    it('invites admins to add the first contact', () => {
      renderAddressBook()

      const emptyState = screen.getByTestId('address-book-empty')
      expect(within(emptyState).getByRole('button', { name: 'Add contact' })).toBeInTheDocument()
      expect(within(emptyState).getByRole('button', { name: 'Import' })).toBeInTheDocument()
    })

    it('offers members no action on an empty book', () => {
      mockRole('member')

      renderAddressBook()

      expect(within(screen.getByTestId('address-book-empty')).queryByRole('button')).not.toBeInTheDocument()
    })

    describe('export', () => {
      let createObjectURL: jest.Mock<string, [Blob]>
      let anchorClick: jest.SpyInstance

      beforeEach(() => {
        createObjectURL = jest.fn<string, [Blob]>(() => 'blob:address-book')
        window.URL.createObjectURL = createObjectURL
        anchorClick = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
      })

      afterEach(() => anchorClick.mockRestore())

      const exportBook = async () => {
        await userEvent.click(screen.getByRole('button', { name: 'Export' }))
        await userEvent.click(screen.getByTestId('export-modal-btn'))
        await waitFor(() => expect(anchorClick).toHaveBeenCalled())
      }

      it('counts one entry per chain before exporting', async () => {
        mockWorkspaceBook({
          items: [
            spaceAddressBookItemBuilder()
              .with({ chainIds: ['1', '100'] })
              .build(),
          ],
        })

        renderAddressBook()
        await userEvent.click(screen.getByRole('button', { name: 'Export' }))

        expect(screen.getByTestId('export-summary')).toHaveTextContent('2 address book entries')
      })

      it('exports the whole book as CSV, one row per chain, with its tags', async () => {
        const ops = spaceAddressBookTagBuilder().with({ id: 1, name: 'Ops' }).build()
        const vendor = spaceAddressBookTagBuilder().with({ id: 2, name: 'Vendor' }).build()
        const item = spaceAddressBookItemBuilder()
          .with({ name: 'Treasury', chainIds: ['1', '100'], tagIds: [1, 2] })
          .build()
        mockWorkspaceBook({ items: [item], tags: [ops, vendor] })

        renderAddressBook()
        await exportBook()

        const csv = (await createObjectURL.mock.calls[0][0].text()).trim()
        expect(csv.split(/\r?\n/)).toEqual([
          'address,name,chainId,tags',
          `${item.address},Treasury,1,Ops;Vendor`,
          `${item.address},Treasury,100,Ops;Vendor`,
        ])
        const anchor = anchorClick.mock.contexts[0] as HTMLAnchorElement
        expect(anchor.getAttribute('download')).toMatch(new RegExp(`^workspace-${SPACE_ID}-address-book`))
      })

      it('tracks the export when the file is downloaded', async () => {
        mockWorkspaceBook({ items: [spaceAddressBookItemBuilder().build()] })

        renderAddressBook()
        await userEvent.click(screen.getByRole('button', { name: 'Export' }))
        expect(mockTrackEvent).not.toHaveBeenCalledWith(SPACE_EVENTS.EXPORT_ADDRESS_BOOK)
        await userEvent.click(screen.getByTestId('export-modal-btn'))

        expect(mockTrackEvent).toHaveBeenCalledWith(SPACE_EVENTS.EXPORT_ADDRESS_BOOK)
      })
    })
  })

  describe('tags', () => {
    const vendor = spaceAddressBookTagBuilder().with({ id: 1, name: 'Vendor', contactCount: 1 }).build()
    const internal = spaceAddressBookTagBuilder().with({ id: 2, name: 'Internal', contactCount: 1 }).build()

    const mockTaggedBook = () => {
      const treasury = spaceAddressBookItemBuilder()
        .with({ name: 'Treasury', tagIds: [2] })
        .build()
      const northwind = spaceAddressBookItemBuilder()
        .with({ name: 'Northwind', tagIds: [1, 2] })
        .build()
      const atlas = spaceAddressBookItemBuilder().with({ name: 'Atlas', tagIds: [] }).build()
      mockWorkspaceBook({ items: [treasury, northwind, atlas], tags: [vendor, internal] })
      return { treasury, northwind, atlas }
    }

    const openFilters = async () => {
      await userEvent.click(screen.getByTestId('filters-dropdown'))
      await waitFor(() => expect(screen.getByRole('listbox', { name: 'Tags' })).toBeInTheDocument())
    }

    const visibleNames = () =>
      screen.getAllByTestId('table-row').map((row) => within(row).getByTestId('table-cell-contact').textContent)

    it("shows each contact's tags", () => {
      mockTaggedBook()

      renderAddressBook()

      expect(
        within(rowOf('Northwind'))
          .getAllByTestId('tag-chip')
          .map((chip) => chip.textContent),
      ).toEqual(['Vendor', 'Internal'])
    })

    it('finds contacts by tag name', async () => {
      mockTaggedBook()

      renderAddressBook()
      await userEvent.type(screen.getByRole('searchbox', { name: /Search contacts/ }), 'vend')

      expect(visibleNames()).toEqual([expect.stringContaining('Northwind')])
    })

    it('keeps the contacts that have every selected tag', async () => {
      mockTaggedBook()

      renderAddressBook()
      await openFilters()
      await userEvent.click(screen.getByRole('option', { name: /Internal/ }))
      await userEvent.click(screen.getByRole('option', { name: /Vendor/ }))

      expect(visibleNames()).toEqual([expect.stringContaining('Northwind')])
    })

    it('tracks the filters once they close with a change', async () => {
      mockTaggedBook()

      renderAddressBook()
      await openFilters()
      await userEvent.click(screen.getByRole('option', { name: /Vendor/ }))
      await userEvent.keyboard('{Escape}')

      expect(mockTrackEvent).toHaveBeenCalledWith(SPACE_EVENTS.CONTACTS_FILTERED, { 'Tag Count': 1 })
    })

    it('moves a filter onto the tag a rename merged it into', async () => {
      mockTaggedBook()
      mockRenameTag.mockResolvedValue({ mergedIntoId: 2 })

      const { rerender } = renderAddressBook()
      await openFilters()
      await userEvent.click(screen.getByRole('option', { name: /Vendor/ }))
      await userEvent.click(screen.getByRole('button', { name: 'Rename Vendor' }))
      await userEvent.clear(screen.getByTestId('facet-option-rename-input'))
      await userEvent.type(screen.getByTestId('facet-option-rename-input'), 'Internal{Enter}')

      expect(mockRenameTag).toHaveBeenCalledWith(vendor, 'Internal')

      const treasury = spaceAddressBookItemBuilder()
        .with({ name: 'Treasury', tagIds: [2] })
        .build()
      const northwind = spaceAddressBookItemBuilder()
        .with({ name: 'Northwind', tagIds: [2] })
        .build()
      mockWorkspaceBook({ items: [treasury, northwind], tags: [{ ...internal, contactCount: 2 }] })
      rerender(<SpaceAddressBookV2 />)

      expect(screen.getByTestId('tag-menu-count')).toHaveTextContent('1')
      expect(visibleNames()).toEqual([expect.stringContaining('Treasury'), expect.stringContaining('Northwind')])
    })

    it('does not track filters a rename changed while the user changed nothing', async () => {
      mockTaggedBook()
      mockRenameTag.mockResolvedValue({ mergedIntoId: 2 })

      const { rerender } = renderAddressBook()
      await openFilters()
      await userEvent.click(screen.getByRole('option', { name: /Vendor/ }))
      await userEvent.keyboard('{Escape}')
      await openFilters()
      await userEvent.click(screen.getByRole('button', { name: 'Rename Vendor' }))
      await userEvent.clear(screen.getByTestId('facet-option-rename-input'))
      await userEvent.type(screen.getByTestId('facet-option-rename-input'), 'Internal{Enter}')
      mockWorkspaceBook({
        items: [
          spaceAddressBookItemBuilder()
            .with({ name: 'Treasury', tagIds: [2] })
            .build(),
        ],
        tags: [{ ...internal, contactCount: 2 }],
      })
      rerender(<SpaceAddressBookV2 />)
      await userEvent.keyboard('{Escape}')

      const filterEvents = mockTrackEvent.mock.calls.filter(([event]) => event === SPACE_EVENTS.CONTACTS_FILTERED)
      expect(filterEvents).toHaveLength(1)
    })

    it('tracks the workspace tag limit reached from the row menu', async () => {
      const tags = buildSpaceAddressBookTags(8)
      mockWorkspaceBook({ items: [spaceAddressBookItemBuilder().with({ name: 'Treasury' }).build()], tags })

      renderAddressBook()
      await openRowMenu('Treasury')
      await userEvent.click(screen.getByRole('menuitem', { name: 'Edit tags' }))
      await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Tags/ }))
      await waitFor(() => expect(screen.getByRole('listbox', { name: 'Tags' })).toBeInTheDocument())
      await userEvent.type(screen.getByRole('searchbox', { name: /create a tag/ }), 'One too many')
      await userEvent.click(screen.getByRole('option', { name: /Create/ }))

      expect(mockTrackEvent).toHaveBeenCalledWith(SPACE_EVENTS.TAG_LIMIT_REACHED, { Location: 'row_menu' })
    })

    it('tracks the workspace tag limit reached from the filters', async () => {
      const tags = buildSpaceAddressBookTags(8)
      mockWorkspaceBook({ items: [spaceAddressBookItemBuilder().with({ name: 'Treasury' }).build()], tags })

      renderAddressBook()
      await openFilters()
      await userEvent.type(screen.getByRole('searchbox', { name: /create a tag/ }), 'One too many')
      await userEvent.click(screen.getByRole('option', { name: /Create/ }))

      expect(mockTrackEvent).toHaveBeenCalledWith(SPACE_EVENTS.TAG_LIMIT_REACHED, { Location: 'filters' })
    })

    it('tracks the workspace tag limit reached from Add contact', async () => {
      mockTaggedBook()

      renderAddressBook()
      await userEvent.click(screen.getByRole('button', { name: 'Add contact tag limit' }))

      expect(mockTrackEvent).toHaveBeenCalledWith(SPACE_EVENTS.TAG_LIMIT_REACHED, { Location: 'add_contact' })
    })

    it('tracks the workspace tag limit reached from Edit contact', async () => {
      mockTaggedBook()

      renderAddressBook()
      await openRowMenu('Treasury')
      await userEvent.click(screen.getByRole('menuitem', { name: 'Edit contact' }))
      await userEvent.click(screen.getByRole('button', { name: 'Edit contact tag limit' }))

      expect(mockTrackEvent).toHaveBeenCalledWith(SPACE_EVENTS.TAG_LIMIT_REACHED, { Location: 'edit_contact' })
    })

    it('clears a tag filter that matches nothing', async () => {
      const unused = spaceAddressBookTagBuilder().with({ id: 3, name: 'Unused', contactCount: 0 }).build()
      mockWorkspaceBook({
        items: [
          spaceAddressBookItemBuilder()
            .with({ name: 'Treasury', tagIds: [2] })
            .build(),
        ],
        tags: [internal, unused],
      })

      renderAddressBook()
      await openFilters()
      await userEvent.click(screen.getByRole('option', { name: /Unused/ }))
      await userEvent.keyboard('{Escape}')
      await userEvent.click(within(screen.getByTestId('address-book-no-results')).getByRole('button'))

      expect(visibleNames()).toEqual([expect.stringContaining('Treasury')])
      expect(screen.queryByTestId('tag-menu-count')).not.toBeInTheDocument()
    })

    it('drops a deleted tag from the filters', async () => {
      mockTaggedBook()

      const { rerender } = renderAddressBook()
      await openFilters()
      await userEvent.click(screen.getByRole('option', { name: /Vendor/ }))
      expect(screen.getByTestId('tag-menu-count')).toHaveTextContent('1')

      mockWorkspaceBook({
        items: [
          spaceAddressBookItemBuilder()
            .with({ name: 'Treasury', tagIds: [2] })
            .build(),
        ],
        tags: [internal],
      })
      rerender(<SpaceAddressBookV2 />)

      expect(screen.queryByTestId('tag-menu-count')).not.toBeInTheDocument()
    })

    it("saves a contact's tags from the row menu", async () => {
      mockRole('member')
      const { northwind } = mockTaggedBook()
      mockSaveContactTags.mockResolvedValue({ saved: true })

      renderAddressBook()
      await openRowMenu('Northwind')
      await userEvent.click(screen.getByRole('menuitem', { name: 'Edit tags' }))
      await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Tags/ }))
      await waitFor(() => expect(screen.getByRole('listbox', { name: 'Tags' })).toBeInTheDocument())
      await userEvent.click(screen.getByRole('option', { name: /Vendor/ }))
      await userEvent.keyboard('{Escape}')
      await userEvent.click(screen.getByTestId('save-tags-btn'))

      expect(mockSaveContactTags).toHaveBeenCalledWith(northwind.address, ['Internal'])
      await waitFor(() => expect(screen.queryByText('Edit tags')).not.toBeInTheDocument())
    })

    it('keeps the tags dialog open with the error CGW returned', async () => {
      mockTaggedBook()
      mockSaveContactTags.mockResolvedValue({ saved: false, error: 'A contact can have at most 3 tags' })

      renderAddressBook()
      await openRowMenu('Treasury')
      await userEvent.click(screen.getByRole('menuitem', { name: 'Edit tags' }))
      await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Tags/ }))
      await waitFor(() => expect(screen.getByRole('listbox', { name: 'Tags' })).toBeInTheDocument())
      await userEvent.click(screen.getByRole('option', { name: /Vendor/ }))
      await userEvent.keyboard('{Escape}')
      await userEvent.click(screen.getByTestId('save-tags-btn'))

      expect(await screen.findByText('A contact can have at most 3 tags')).toBeInTheDocument()

      await userEvent.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByTestId('save-tags-btn')).not.toBeInTheDocument())
      await openRowMenu('Treasury')
      await userEvent.click(screen.getByRole('menuitem', { name: 'Edit tags' }))

      expect(await screen.findByTestId('save-tags-btn')).toBeInTheDocument()
      expect(screen.queryByText('A contact can have at most 3 tags')).not.toBeInTheDocument()
    })

    it('shows a rename made while the tags dialog is open', async () => {
      const { treasury } = mockTaggedBook()

      const { rerender } = renderAddressBook()
      await openRowMenu('Treasury')
      await userEvent.click(screen.getByRole('menuitem', { name: 'Edit tags' }))
      expect(within(screen.getByRole('dialog')).getByTestId('tag-chip')).toHaveTextContent('Internal')

      mockWorkspaceBook({ items: [treasury], tags: [vendor, { ...internal, name: 'Team' }] })
      rerender(<SpaceAddressBookV2 />)

      expect(within(screen.getByRole('dialog')).getByTestId('tag-chip')).toHaveTextContent('Team')
    })

    it('lets an invited person see tags but not change them', async () => {
      mockRole('invited')
      mockTaggedBook()

      renderAddressBook()

      expect(within(rowOf('Treasury')).getByTestId('tag-chip')).toHaveTextContent('Internal')
      expect(screen.queryByRole('button', { name: 'Actions for Treasury' })).not.toBeInTheDocument()

      await openFilters()

      expect(screen.queryByRole('button', { name: 'Rename Vendor' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Delete Vendor' })).not.toBeInTheDocument()
    })
  })

  describe('tabs', () => {
    it('shows Workspace contacts and Suggested without the private address book', () => {
      mockPrivateAddressBook(false)

      renderAddressBook()

      expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
        'Workspace contacts (0)',
        'Suggested (0)',
      ])
    })

    it('shows the Suggested tab with its count after Workspace contacts', () => {
      const shared = signerBuilder().build()
      mockWorkspaceBook({ items: [spaceAddressBookItemBuilder().with({ address: shared.address }).build()] })
      mockSigners({ signers: [signerBuilder().build(), shared] })

      renderAddressBook()

      expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
        'Workspace contacts (1)',
        'Suggested (1)',
        'Local contacts (0)',
        'Pending (0)',
      ])
    })

    it('hides the count until suggestions have loaded', () => {
      mockSigners({ signers: [signerBuilder().build()], isLoading: true })

      renderAddressBook()

      expect(screen.getByRole('tab', { name: 'Suggested' })).toBeInTheDocument()
    })

    it('reloads the suggestions after they failed to load', async () => {
      const refetch = jest.fn()
      mockSigners({ isError: true, refetch })

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Suggested' }))
      await userEvent.click(within(screen.getByTestId('suggestions-error')).getByRole('button', { name: 'Reload' }))

      expect(refetch).toHaveBeenCalledTimes(1)
    })

    it('closes an open add dialog when the Workspace changes', async () => {
      mockSigners({ signers: [signerBuilder().build()] })
      const { rerender } = renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Suggested (1)' }))
      await userEvent.click(screen.getByRole('button', { name: 'Add to Workspace' }))
      expect(screen.getByRole('dialog')).toBeInTheDocument()

      ;(useCurrentSpaceId as jest.Mock).mockReturnValue(faker.string.numeric(3))
      rerender(<SpaceAddressBookV2 />)

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('offers admins to add a suggestion', async () => {
      mockSigners({ signers: [signerBuilder().build()] })

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Suggested (1)' }))

      expect(screen.getByRole('button', { name: 'Add to Workspace' })).toBeInTheDocument()
    })

    it('offers members a request instead of adding a suggestion', async () => {
      const signer = signerBuilder().build()
      mockRole('member')
      mockSigners({ signers: [signer] })

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Suggested (1)' }))

      expect(screen.getByRole('button', { name: `Request ${signer.safes[0].name} signer 1` })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Add to Workspace' })).not.toBeInTheDocument()
    })

    it.each(['admin', 'member'] as const)('hides suggestions with a pending request from the %s', async (role) => {
      const [requested, open] = [signerBuilder().build(), signerBuilder().build()]
      mockRole(role)
      mockSigners({ signers: [requested, open] })
      mockRequests({ items: [spaceAddressBookRequestBuilder().with({ address: requested.address }).build()] })

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Suggested (1)' }))

      expect(screen.getByText(`${open.safes[0].name} signer 1`)).toBeInTheDocument()
      expect(screen.queryByText(`${requested.safes[0].name} signer 1`)).not.toBeInTheDocument()
    })

    it('keeps suggestions with a pending request without the private address book', () => {
      const signer = signerBuilder().build()
      mockPrivateAddressBook(false)
      mockSigners({ signers: [signer] })
      mockRequests({ items: [spaceAddressBookRequestBuilder().with({ address: signer.address }).build()] })

      renderAddressBook()

      expect(screen.getByRole('tab', { name: 'Suggested (1)' })).toBeInTheDocument()
    })

    it.each(['admin', 'member'] as const)('hides suggestions saved in Local contacts from the %s', async (role) => {
      const [saved, open] = [signerBuilder().build(), signerBuilder().build()]
      mockRole(role)
      mockSigners({ signers: [saved, open] })

      renderAddressBook({ '137': { [saved.address]: faker.person.fullName() } })
      await userEvent.click(screen.getByRole('tab', { name: 'Suggested (1)' }))

      expect(screen.getByText(`${open.safes[0].name} signer 1`)).toBeInTheDocument()
      expect(screen.queryByText(`${saved.safes[0].name} signer 1`)).not.toBeInTheDocument()
    })

    it('suggests a Local contact again once it is deleted from the local book', async () => {
      const signer = signerBuilder().build()
      mockSigners({ signers: [signer] })

      renderAddressBook({ '1': { [signer.address]: faker.person.fullName() } })
      expect(screen.getByRole('tab', { name: 'Suggested (0)' })).toBeInTheDocument()

      act(() => {
        getStoreInstance().dispatch(removeAddressBookEntry({ chainId: '1', address: signer.address }))
      })

      expect(screen.getByRole('tab', { name: 'Suggested (1)' })).toBeInTheDocument()
    })

    it('keeps suggestions saved in Local contacts without the private address book', () => {
      const signer = signerBuilder().build()
      mockPrivateAddressBook(false)
      mockSigners({ signers: [signer] })

      renderAddressBook({ '1': { [signer.address]: faker.person.fullName() } })

      expect(screen.getByRole('tab', { name: 'Suggested (1)' })).toBeInTheDocument()
    })

    it('waits for the pending requests before showing suggestions', async () => {
      mockSigners({ signers: [signerBuilder().build()] })
      mockRequests({ isLoading: true })

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Suggested' }))

      expect(screen.getByTestId('suggestions-loading')).toBeInTheDocument()
    })

    it('reloads the pending requests when they failed to load on the Suggested tab', async () => {
      const signersRefetch = jest.fn()
      const requestsRefetch = jest.fn()
      mockSigners({ signers: [signerBuilder().build()], refetch: signersRefetch })
      mockRequests({ isError: true, refetch: requestsRefetch })

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Suggested' }))
      await userEvent.click(within(screen.getByTestId('suggestions-error')).getByRole('button', { name: 'Reload' }))

      expect(requestsRefetch).toHaveBeenCalledTimes(1)
      expect(signersRefetch).not.toHaveBeenCalled()
    })

    it('shows the pending requests', async () => {
      const [first, second] = [spaceAddressBookRequestBuilder().build(), spaceAddressBookRequestBuilder().build()]
      mockRequests({ items: [first, second] })

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Pending (2)' }))

      expect(rowOf(first.name)).toBeInTheDocument()
      expect(rowOf(second.name)).toBeInTheDocument()
    })

    it('searches the pending requests by requester and keeps the tab count', async () => {
      const [first, second] = [spaceAddressBookRequestBuilder().build(), spaceAddressBookRequestBuilder().build()]
      mockRequests({ items: [first, second] })

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Pending (2)' }))
      await userEvent.type(screen.getByLabelText('Search contacts by name, address or member'), first.requestedBy)

      expect(rowOf(first.name)).toBeInTheDocument()
      expect(screen.queryByText(second.name)).not.toBeInTheDocument()
      expect(screen.getByRole('tab', { name: 'Pending (2)' })).toBeInTheDocument()
    })

    it('shows no results for a pending search that matches nothing', async () => {
      mockRequests({ items: [spaceAddressBookRequestBuilder().build()] })

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Pending (1)' }))
      await userEvent.type(screen.getByLabelText('Search contacts by name, address or member'), 'no such request')

      expect(screen.getByTestId('address-book-no-results')).toBeInTheDocument()
    })

    it('lets an admin accept and decline a request', async () => {
      const [first, second] = [spaceAddressBookRequestBuilder().build(), spaceAddressBookRequestBuilder().build()]
      mockRequests({ items: [first, second] })
      const { approve, reject } = mockRequestActions()

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Pending (2)' }))
      await userEvent.click(within(rowOf(second.name)).getByRole('button', { name: 'Accept' }))
      await userEvent.click(within(rowOf(first.name)).getByRole('button', { name: 'Decline' }))

      expect(approve).toHaveBeenCalledWith(second.id)
      expect(reject).toHaveBeenCalledWith(first.id)
    })

    it('shows members their requests as pending, without Accept or Decline', async () => {
      const request = spaceAddressBookRequestBuilder().build()
      mockRole('member')
      mockRequests({ items: [request] })

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Pending (1)' }))

      const row = rowOf(request.name)
      expect(within(row).getByText('Pending')).toBeInTheDocument()
      expect(within(row).queryByRole('button', { name: 'Accept' })).not.toBeInTheDocument()
    })

    it('names the member who asked for the contact', async () => {
      const request = spaceAddressBookRequestBuilder().with({ requestedByUserId: 5 }).build()
      mockRequests({ items: [request] })
      ;(useMemberNameResolver as jest.Mock).mockReturnValue((userId?: number) =>
        userId === 5 ? 'Lena Fischer' : undefined,
      )

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Pending (1)' }))

      expect(within(rowOf(request.name)).getByText('Lena Fischer')).toBeInTheDocument()
    })

    it('marks a request for an address the Workspace already has', async () => {
      const request = spaceAddressBookRequestBuilder().build()
      mockRequests({ items: [request] })
      mockWorkspaceBook({
        items: [spaceAddressBookItemBuilder().with({ address: request.address.toLowerCase() }).build()],
      })

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Pending (1)' }))

      expect(within(rowOf(request.name)).getByText('Already in Workspace')).toBeInTheDocument()
    })

    it('holds Accept until the Workspace address book has loaded', async () => {
      mockRequests({ items: [spaceAddressBookRequestBuilder().build()] })
      mockWorkspaceBook({ isLoading: true })

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Pending (1)' }))

      expect(screen.getByTestId('pending-requests-loading')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Accept' })).not.toBeInTheDocument()
    })

    it('reloads the Workspace address book when it failed, before offering Accept', async () => {
      mockRequests({ items: [spaceAddressBookRequestBuilder().build()] })
      const refetchBook = mockWorkspaceBook({ isError: true })

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Pending (1)' }))
      await userEvent.click(within(screen.getByTestId('pending-requests-error')).getByRole('button'))

      expect(screen.queryByRole('button', { name: 'Accept' })).not.toBeInTheDocument()
      expect(refetchBook).toHaveBeenCalled()
    })

    it('reloads the requests from the error state', async () => {
      const refetch = jest.fn()
      mockRequests({ isError: true, refetch })

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Pending' }))
      await userEvent.click(within(screen.getByTestId('pending-requests-error')).getByRole('button'))

      expect(refetch).toHaveBeenCalled()
    })

    it('shows the loading state while the requests load', async () => {
      mockRequests({ isLoading: true })

      renderAddressBook()
      await userEvent.click(screen.getByRole('tab', { name: 'Pending' }))

      expect(screen.getByTestId('pending-requests-loading')).toBeInTheDocument()
    })

    it('starts the search over on another tab', async () => {
      mockWorkspaceBook({ items: [spaceAddressBookItemBuilder().with({ name: 'Treasury' }).build()] })

      renderAddressBook({ '1': { [checksumAddress(faker.finance.ethereumAddress())]: 'Hardware wallet' } })
      await userEvent.type(screen.getByRole('searchbox'), 'treas')
      await openLocalTab()

      expect(screen.getByRole('searchbox')).toHaveValue('')
    })
  })

  describe('local contacts', () => {
    const hardwareWallet = checksumAddress(faker.finance.ethereumAddress())

    it('offers CSV import and export next to Add local contact', async () => {
      renderAddressBook({ '1': { [hardwareWallet]: 'Hardware wallet' } })
      await openLocalTab()

      const csvGroup = within(screen.getByTestId('address-book-toolbar')).getByRole('group', {
        name: 'Import and export',
      })
      expect(within(csvGroup).getByRole('button', { name: 'Import' })).toBeEnabled()
      expect(within(csvGroup).getByRole('button', { name: 'Export' })).toBeEnabled()
      // Same lucide icons as the Workspace contacts tab
      expect(
        within(csvGroup).getByRole('button', { name: 'Import' }).querySelector('.lucide-file-up'),
      ).toBeInTheDocument()
      expect(
        within(csvGroup).getByRole('button', { name: 'Export' }).querySelector('.lucide-download'),
      ).toBeInTheDocument()
      const toolbar = screen.getByTestId('address-book-toolbar')
      expect(within(toolbar).getByRole('button', { name: 'Add local contact' })).toBeInTheDocument()
    })

    it('offers CSV import on an empty local book, with Export disabled', async () => {
      renderAddressBook()
      await openLocalTab()

      const emptyState = screen.getByTestId('address-book-empty')
      expect(within(emptyState).getByRole('button', { name: 'Import' })).toBeEnabled()
      expect(within(emptyState).getByRole('button', { name: 'Export' })).toBeDisabled()
      expect(
        within(emptyState).getByRole('button', { name: 'Import' }).querySelector('.lucide-file-up'),
      ).toBeInTheDocument()
    })

    it('merges a local contact saved on several chains into one row', async () => {
      renderAddressBook({
        '1': { [hardwareWallet]: 'Hardware wallet' },
        '100': { [hardwareWallet]: 'Hardware wallet' },
      })
      await openLocalTab()

      expect(screen.getByRole('tab', { name: 'Local contacts (1)' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Add Hardware wallet to Workspace on 1,100' })).toBeInTheDocument()
    })

    it("links each local contact to the current chain's explorer", async () => {
      renderAddressBook({ '1': { [hardwareWallet]: 'Hardware wallet' } })
      await openLocalTab()

      expect(within(rowOf('Hardware wallet')).getByRole('link')).toHaveAttribute('href', `${EXPLORER}${hardwareWallet}`)
    })

    it('offers members to request a contact, showing ones already requested', async () => {
      mockRole('member')
      const requested = checksumAddress(faker.finance.ethereumAddress())
      mockRequests({ items: [spaceAddressBookRequestBuilder().with({ address: requested.toLowerCase() }).build()] })

      renderAddressBook({ '1': { [hardwareWallet]: 'Hardware wallet', [requested]: 'Vendor' } })
      await openLocalTab()

      expect(screen.getByRole('button', { name: 'Request Hardware wallet' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Vendor requested' })).toBeInTheDocument()
    })

    it('offers invitees no way to share a contact', async () => {
      mockRole('invited')

      renderAddressBook({ '1': { [hardwareWallet]: 'Hardware wallet' } })
      await openLocalTab()

      expect(screen.queryByRole('button', { name: /^(Add|Request) Hardware wallet/ })).not.toBeInTheDocument()
    })

    it('marks a contact the Workspace already has as shared', async () => {
      mockWorkspaceBook({
        items: [spaceAddressBookItemBuilder().with({ address: hardwareWallet.toLowerCase() }).build()],
      })

      renderAddressBook({ '1': { [hardwareWallet]: 'Hardware wallet' } })
      await openLocalTab()

      expect(within(rowOf('Hardware wallet')).getByText('Already shared')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Add Hardware wallet/ })).not.toBeInTheDocument()
    })

    it('says a contact is already shared in words in the compact layout', async () => {
      mockIsMobile.mockReturnValue(true)
      mockWorkspaceBook({
        items: [spaceAddressBookItemBuilder().with({ address: hardwareWallet.toLowerCase() }).build()],
      })

      renderAddressBook({ '1': { [hardwareWallet]: 'Hardware wallet' } })
      await openLocalTab()

      expect(within(rowOf('Hardware wallet')).getByText('Already shared')).toBeInTheDocument()
    })

    it('holds the share action back until the workspace book is read', async () => {
      mockWorkspaceBook({ isLoading: true })

      renderAddressBook({ '1': { [hardwareWallet]: 'Hardware wallet' } })
      await openLocalTab()

      expect(screen.queryByRole('button', { name: /^Add Hardware wallet/ })).not.toBeInTheDocument()
    })

    it('edits a local contact on all its chains', async () => {
      mockRole('member')

      renderAddressBook({
        '1': { [hardwareWallet]: 'Hardware wallet' },
        '100': { [hardwareWallet]: 'Hardware wallet' },
      })
      await openLocalTab()
      await openRowMenu('Hardware wallet')
      await userEvent.click(screen.getByRole('menuitem', { name: 'Edit contact' }))

      expect(screen.getByRole('dialog')).toHaveTextContent('Editing local Hardware wallet on 1,100')
    })

    it('deletes a local contact from every chain', async () => {
      renderAddressBook({
        '1': { [hardwareWallet]: 'Hardware wallet' },
        '100': { [hardwareWallet]: 'Hardware wallet' },
      })
      await openLocalTab()
      await openRowMenu('Hardware wallet')
      await userEvent.click(screen.getByRole('menuitem', { name: 'Delete contact' }))
      await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }))

      expect(await screen.findByTestId('address-book-empty')).toHaveTextContent('No local contacts yet')
      expect(screen.getByRole('tab', { name: 'Local contacts (0)' })).toBeInTheDocument()
    })

    it('deletes a local contact saved under several casings of its address', async () => {
      renderAddressBook({
        '1': { [hardwareWallet]: 'Hardware wallet', [hardwareWallet.toLowerCase()]: 'Hardware wallet' },
        '100': { [hardwareWallet.toLowerCase()]: 'Hardware wallet' },
      })
      await openLocalTab()
      await openRowMenu('Hardware wallet')
      await userEvent.click(screen.getByRole('menuitem', { name: 'Delete contact' }))
      await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }))

      expect(await screen.findByTestId('address-book-empty')).toBeInTheDocument()
      expect(localBook()).toEqual({})
    })

    it('renames a local contact saved under several casings to one entry per chain', async () => {
      renderAddressBook({
        '1': { [hardwareWallet]: 'Hardware wallet' },
        '100': { [hardwareWallet.toLowerCase()]: 'Hardware wallet', [hardwareWallet]: 'Hardware wallet' },
      })
      await openLocalTab()
      await openRowMenu('Hardware wallet')
      await userEvent.click(screen.getByRole('menuitem', { name: 'Edit contact' }))
      await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))

      expect(localBook()).toEqual({
        '1': { [hardwareWallet]: 'Renamed' },
        '100': { [hardwareWallet]: 'Renamed' },
      })
    })

    it('leaves the local address book as it was when an edit is cancelled', async () => {
      const book = {
        '1': { [hardwareWallet]: 'Hardware wallet' },
        '100': { [hardwareWallet.toLowerCase()]: 'Hardware wallet' },
      }
      renderAddressBook(book)
      await openLocalTab()
      await openRowMenu('Hardware wallet')
      await userEvent.click(screen.getByRole('menuitem', { name: 'Edit contact' }))
      await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))

      expect(localBook()).toEqual(book)
    })

    it('offers to add the first local contact', async () => {
      renderAddressBook()
      await openLocalTab()

      expect(
        within(screen.getByTestId('address-book-empty')).getByRole('button', { name: 'Add local contact' }),
      ).toBeInTheDocument()
    })
  })
})
