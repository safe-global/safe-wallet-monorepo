import { render, screen } from '@/tests/test-utils'
import userEvent from '@testing-library/user-event'
import type { GetSpaceResponse } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import SpaceContextMenu from '../SpaceContextMenu'
import { downloadCsv } from '../../../utils/downloadCsv'
import { showNotification } from '@/store/notificationsSlice'
import { useSpaceDeletionGuard } from '../../../hooks/billing/useSpaceDeletionGuard'

const mockFetchAddressBook = vi.fn()
vi.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', async () => ({
  ...(await vi.importActual('@safe-global/store/gateway/AUTO_GENERATED/spaces')),
  useLazyAddressBooksGetAddressBookItemsV1Query: () => [mockFetchAddressBook, { isFetching: false }],
}))
vi.mock('../../../utils/downloadCsv', () => ({
  downloadCsv: vi.fn(),
}))
vi.mock('@/store/notificationsSlice', async () => ({
  ...(await vi.importActual('@/store/notificationsSlice')),
  showNotification: vi.fn(() => ({ type: 'test/notification' })),
}))

vi.mock('../../../hooks/billing/useSpaceDeletionGuard', () => ({
  useSpaceDeletionGuard: vi.fn(() => ({ isDeletionBlocked: false })),
}))

const space = { uuid: 'space-1', name: 'Acme Inc', members: [] } as unknown as GetSpaceResponse

const openMenu = async () => {
  render(<SpaceContextMenu space={space} />)
  await userEvent.click(screen.getByTestId('space-card-context-menu-button'))
  return screen.findByTestId('download-address-book-button')
}

describe('SpaceContextMenu', () => {
  beforeEach(() => vi.clearAllMocks())

  it('downloads the shared address book fetched from the CGW as CSV', async () => {
    mockFetchAddressBook.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          spaceId: 'space-1',
          data: [{ address: '0x0000000000000000000000000000000000000001', name: 'Treasury', chainIds: ['1', '10'] }],
        }),
    })

    await userEvent.click(await openMenu())

    expect(mockFetchAddressBook).toHaveBeenCalledWith({ spaceId: 'space-1' })
    expect(downloadCsv).toHaveBeenCalledWith(
      'workspace-space-1-address-book.csv',
      [
        'address,name,chainId',
        '0x0000000000000000000000000000000000000001,Treasury,1',
        '0x0000000000000000000000000000000000000001,Treasury,10',
      ].join('\r\n'),
    )
    expect(showNotification).not.toHaveBeenCalled()
  })

  it('shows an error notification and downloads nothing when the request fails', async () => {
    mockFetchAddressBook.mockReturnValue({ unwrap: () => Promise.reject({ status: 500 }) })

    await userEvent.click(await openMenu())

    expect(downloadCsv).not.toHaveBeenCalled()
    expect(showNotification).toHaveBeenCalledWith(expect.objectContaining({ variant: 'error' }))
  })

  it('only checks whether the space can be deleted once the menu is open', async () => {
    render(<SpaceContextMenu space={space} />)

    expect(useSpaceDeletionGuard).toHaveBeenCalledWith(null)
    expect(useSpaceDeletionGuard).not.toHaveBeenCalledWith('space-1')

    await userEvent.click(screen.getByTestId('space-card-context-menu-button'))
    await screen.findByTestId('remove-button')

    expect(useSpaceDeletionGuard).toHaveBeenLastCalledWith('space-1')
    expect(screen.getByTestId('remove-button')).not.toHaveAttribute('aria-disabled', 'true')
  })

  it('disables removing a space whose subscription is still live', async () => {
    vi.mocked(useSpaceDeletionGuard).mockReturnValue({
      isDeletionBlocked: true,
      blockedReason: 'Cancel the subscription before deleting this Workspace.',
    })

    await openMenu()

    expect(screen.getByTestId('remove-button')).toHaveAttribute('aria-disabled', 'true')
  })
})
