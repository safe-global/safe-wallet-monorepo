import type * as UseSpaceMembersModule from '../../../public/hooks/useSpaceMembers'
import type { Mock } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import SpaceSafeContextMenu from '../SpaceSafeContextMenu'
import { isMultiChainSafeItem } from '@/hooks/safes/isMultiChainSafeItem'
import type { SafeItem, MultiChainSafeItem } from '@safe-global/views/hooks/safes/types'
import { useAddressBookWriteScope } from '../../../public/hooks/useAddressBookWriteScope'
import { useIsAdmin } from '../../../public/hooks/useSpaceMembers'
import { useSafeDisplayName } from '@/hooks/useSafeDisplayName'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'

vi.mock('../../../public/hooks/useSpaceMembers', async () => {
  const actualUseSpaceMembers = await vi.importActual<typeof UseSpaceMembersModule>(
    '../../../public/hooks/useSpaceMembers',
  )
  return {
    ...actualUseSpaceMembers,
    useIsAdmin: vi.fn(),
  }
})
vi.mock('../../../public/hooks/useAddressBookWriteScope', () => ({
  useAddressBookWriteScope: vi.fn(),
}))
vi.mock('@/hooks/useSafeDisplayName', () => ({
  useSafeDisplayName: vi.fn(),
}))
vi.mock('@/services/analytics')
vi.mock('@/hooks/safes/isMultiChainSafeItem', () => ({
  isMultiChainSafeItem: vi.fn(),
}))

vi.mock('../RemoveSafeDialog', () => {
  return { default: vi.fn(() => <div data-testid="remove-safe-dialog">Remove Safe Dialog</div>) }
})

vi.mock('@/components/address-book/EntryDialog', () => {
  return { default: vi.fn(() => <div data-testid="entry-dialog">Entry Dialog</div>) }
})

describe('SpaceSafeContextMenu', () => {
  const mockSafeItem: SafeItem = {
    address: '0x123',
    chainId: '5',
    isReadOnly: false,
    isPinned: false,
    lastVisited: 0,
    name: 'Test Safe',
  }

  const mockMultiChainSafeItem: MultiChainSafeItem = {
    address: '0x123',
    name: 'Multi Chain Safe',
    safes: [
      { address: '0x123', chainId: '5', isReadOnly: false, isPinned: false, lastVisited: 0, name: 'Test Safe 1' },
      { address: '0x123', chainId: '1', isReadOnly: false, isPinned: false, lastVisited: 0, name: 'Test Safe 2' },
    ],
    isPinned: false,
    lastVisited: 0,
  }

  const mockWriteScope = (canRename: boolean) => {
    ;(useAddressBookWriteScope as Mock).mockReturnValue({ scope: 'workspace', canRename })
  }

  beforeEach(() => {
    vi.clearAllMocks()
    ;(useSafeDisplayName as Mock).mockReturnValue('Test Safe Name')
    ;(useIsAdmin as Mock).mockReturnValue(false)
    mockWriteScope(true)
    ;(isMultiChainSafeItem as unknown as Mock).mockImplementation(
      (item) => 'safes' in item && Array.isArray(item.safes),
    )
  })

  it('renders with a SafeItem', () => {
    render(<SpaceSafeContextMenu safeItem={mockSafeItem} />)

    const menuButton = screen.getByRole('button')
    expect(menuButton).toBeInTheDocument()
  })

  it('renders with a MultiChainSafeItem', () => {
    render(<SpaceSafeContextMenu safeItem={mockMultiChainSafeItem} />)

    const menuButton = screen.getByRole('button')
    expect(menuButton).toBeInTheDocument()
  })

  it('opens context menu when clicking the button', async () => {
    render(<SpaceSafeContextMenu safeItem={mockSafeItem} />)

    const menuButton = screen.getByRole('button')
    fireEvent.click(menuButton)

    await waitFor(() => {
      expect(screen.getByText('Rename')).toBeInTheDocument()
    })
  })

  it('shows "Rename" when safe has no name', async () => {
    ;(useSafeDisplayName as Mock).mockReturnValue('')

    render(<SpaceSafeContextMenu safeItem={mockSafeItem} />)

    const menuButton = screen.getByRole('button')
    fireEvent.click(menuButton)

    await waitFor(() => {
      expect(screen.getByText('Rename')).toBeInTheDocument()
    })
  })

  it('shows "Rename" when safe has a name in address book', async () => {
    render(<SpaceSafeContextMenu safeItem={mockSafeItem} />)

    const menuButton = screen.getByRole('button')
    fireEvent.click(menuButton)

    await waitFor(() => {
      expect(screen.getByText('Rename')).toBeInTheDocument()
    })
  })

  it('shows "Rename" when MultiChainSafeItem has a name', async () => {
    render(<SpaceSafeContextMenu safeItem={mockMultiChainSafeItem} />)

    const menuButton = screen.getByRole('button')
    fireEvent.click(menuButton)

    await waitFor(() => {
      expect(screen.getByText('Rename')).toBeInTheDocument()
    })
  })

  it('shows Remove option for admin users', async () => {
    ;(useIsAdmin as Mock).mockReturnValue(true)

    render(<SpaceSafeContextMenu safeItem={mockSafeItem} />)

    const menuButton = screen.getByRole('button')
    fireEvent.click(menuButton)

    await waitFor(() => {
      expect(screen.getByText('Remove from Workspace')).toBeInTheDocument()
    })
  })

  it('does not show Remove option for non-admin users', async () => {
    render(<SpaceSafeContextMenu safeItem={mockSafeItem} />)

    const menuButton = screen.getByRole('button')
    fireEvent.click(menuButton)

    await waitFor(() => {
      expect(screen.queryByText('Remove from Workspace')).not.toBeInTheDocument()
    })
  })

  it('opens EntryDialog when clicking Rename option', async () => {
    render(<SpaceSafeContextMenu safeItem={mockSafeItem} />)

    const menuButton = screen.getByRole('button')
    fireEvent.click(menuButton)

    await waitFor(() => {
      const renameOption = screen.getByText('Rename')
      fireEvent.click(renameOption)
    })

    // Verify the EntryDialog is rendered
    expect(screen.getByTestId('entry-dialog')).toBeInTheDocument()
  })

  it('disables Rename for a member looking at a workspace Safe', async () => {
    mockWriteScope(false)

    render(<SpaceSafeContextMenu safeItem={mockSafeItem} />)

    fireEvent.click(screen.getByRole('button'))

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Rename' })).toHaveAttribute('data-disabled')
    })

    fireEvent.click(screen.getByText('Rename'))
    expect(screen.queryByTestId('entry-dialog')).not.toBeInTheDocument()
  })

  it('opens RemoveSafeDialog when clicking Remove option', async () => {
    ;(useIsAdmin as Mock).mockReturnValue(true)

    render(<SpaceSafeContextMenu safeItem={mockSafeItem} />)

    const menuButton = screen.getByRole('button')
    fireEvent.click(menuButton)

    await waitFor(() => {
      const removeOption = screen.getByText('Remove from Workspace')
      fireEvent.click(removeOption)
    })

    // Verify the RemoveSafeDialog is rendered
    expect(screen.getByTestId('remove-safe-dialog')).toBeInTheDocument()
    expect(trackEvent).toHaveBeenCalledWith(SPACE_EVENTS.DELETE_ACCOUNT_MODAL, undefined)
  })
})
