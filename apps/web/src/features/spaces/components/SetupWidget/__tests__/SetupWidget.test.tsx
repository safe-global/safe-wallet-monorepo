import type * as UseSpaceMembersModule from '../../../public/hooks/useSpaceMembers'
import type { Mock } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@/tests/test-utils'
import { useSpaceSafes } from '../../../public/hooks/useSpaceSafes'
import { useSpaceMembersByStatus } from '../../../public/hooks/useSpaceMembers'
import useGetSpaceAddressBook from '../../../public/hooks/useGetSpaceAddressBook'
import SetupWidget from '../index'

vi.mock('../../../public/hooks/useSpaceSafes', () => ({
  useSpaceSafes: vi.fn(() => ({ allSafes: [] })),
}))
vi.mock('../../../public/hooks/useSpaceMembers', async () => {
  const actualUseSpaceMembers = await vi.importActual<typeof UseSpaceMembersModule>(
    '../../../public/hooks/useSpaceMembers',
  )
  return {
    ...actualUseSpaceMembers,
    useSpaceMembersByStatus: vi.fn(() => ({ activeMembers: [], invitedMembers: [] })),
  }
})
vi.mock('../../../public/hooks/useGetSpaceAddressBook', async () => ({
  ...(await vi.importActual('../../../public/hooks/useGetSpaceAddressBook')),
  default: vi.fn(() => []),
}))
vi.mock('../../../public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: vi.fn(() => '1'),
}))

const mockDismiss = vi.fn()
const mockUseSetupWidgetDismissal = vi.fn(() => ({ isHidden: false, dismiss: mockDismiss }))

vi.mock('../../../hooks/useSetupWidgetDismissal', () => ({
  useSetupWidgetDismissal: () => mockUseSetupWidgetDismissal(),
}))

vi.mock('@/hooks/safes/useAllSafesGrouped', async () => ({
  ...(await vi.importActual('@/hooks/safes/useAllSafesGrouped')),
  flattenSafeItems: vi.fn((items: unknown[]) => items),
}))
vi.mock('@/hooks/safes/isMultiChainSafeItem', () => ({
  isMultiChainSafeItem: vi.fn(() => false),
}))

vi.mock('../../SpaceAddressBook/Import/ImportAddressBookDialog', () => ({
  default: function MockImportAddressBookDialog() {
    return <div data-testid="import-address-book-dialog" />
  },
}))

vi.mock('../../AddAccounts', () => ({
  default: function MockAddAccounts({ externalOpen }: { externalOpen?: boolean }) {
    return externalOpen ? <div data-testid="add-accounts-dialog" /> : null
  },
}))

vi.mock('../../SpaceInfoModal', () => ({
  default: function MockSpaceInfoModal({ onClose }: { onClose: () => void }) {
    return (
      <div data-testid="space-info-modal">
        <button data-testid="close-space-info-modal" onClick={onClose}>
          Close
        </button>
      </div>
    )
  },
}))

const setStepData = ({
  addressBook = [] as unknown[],
  safes = [] as unknown[],
  activeMembers = [] as unknown[],
  invitedMembers = [] as unknown[],
}) => {
  ;(useGetSpaceAddressBook as Mock).mockReturnValue(addressBook)
  ;(useSpaceSafes as Mock).mockReturnValue({ allSafes: safes })
  ;(useSpaceMembersByStatus as Mock).mockReturnValue({ activeMembers, invitedMembers })
}

describe('SetupWidget', () => {
  beforeEach(() => {
    mockDismiss.mockClear()
    mockUseSetupWidgetDismissal.mockReturnValue({ isHidden: false, dismiss: mockDismiss })

    setStepData({})
  })

  it('renders the widget title', () => {
    render(<SetupWidget />)

    expect(screen.getByText('Set up your Workspace')).toBeInTheDocument()
  })

  it('renders all four setup steps', () => {
    render(<SetupWidget />)

    expect(screen.getByText('Import your address book')).toBeInTheDocument()
    expect(screen.getByText('Add your Safe accounts')).toBeInTheDocument()
    expect(screen.getByText('Invite team members')).toBeInTheDocument()
    expect(screen.getByText('Explore Workspaces')).toBeInTheDocument()
  })

  it('renders the dismiss button', () => {
    render(<SetupWidget />)

    expect(screen.getByText('Dismiss')).toBeInTheDocument()
  })

  it('hides the widget when dismiss is clicked', async () => {
    render(<SetupWidget />)

    fireEvent.click(screen.getByText('Dismiss'))

    await waitFor(() => expect(screen.queryByText('Set up your Workspace')).not.toBeInTheDocument(), {
      timeout: 3000,
    })
  })

  it('records the dismissal once the widget has faded out', async () => {
    const onDismiss = vi.fn()
    render(<SetupWidget onDismiss={onDismiss} />)

    fireEvent.click(screen.getByText('Dismiss'))

    await waitFor(() => expect(mockDismiss).toHaveBeenCalledTimes(1), { timeout: 3000 })
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('does not render when dismissed for the space', () => {
    mockUseSetupWidgetDismissal.mockReturnValue({ isHidden: true, dismiss: mockDismiss })

    render(<SetupWidget />)

    expect(screen.queryByText('Set up your Workspace')).not.toBeInTheDocument()
  })

  it('opens the import address book dialog when step is clicked', () => {
    render(<SetupWidget />)

    fireEvent.click(screen.getByText('Import your address book'))

    expect(screen.getByTestId('import-address-book-dialog')).toBeInTheDocument()
  })

  it('renders the test id', () => {
    render(<SetupWidget />)

    expect(screen.getByTestId('space-dashboard-setup-widget')).toBeInTheDocument()
  })

  it('sorts completed steps before incomplete ones', () => {
    setStepData({ addressBook: [{ name: 'Alice', address: '0x1' }], safes: [{ address: '0x2', chainId: '1' }] })

    render(<SetupWidget />)

    const allStepLabels = [
      'Import your address book',
      'Add your Safe accounts',
      'Invite team members',
      'Explore Workspaces',
    ]
    const steps = screen
      .getAllByRole('button')
      .filter((el) => allStepLabels.some((label) => el.textContent?.includes(label)))

    expect(steps[0]).toHaveTextContent('Import your address book')
    expect(steps[1]).toHaveTextContent('Add your Safe accounts')
    expect(steps[2]).toHaveTextContent('Invite team members')
    expect(steps[3]).toHaveTextContent('Explore Workspaces')
  })

  it('opens the Introducing Spaces modal when Explore Spaces is clicked', () => {
    render(<SetupWidget />)

    fireEvent.click(screen.getByText('Explore Workspaces'))

    expect(screen.getByTestId('space-info-modal')).toBeInTheDocument()
  })

  it('does not render once the three setup steps are completed', () => {
    setStepData({
      addressBook: [{ name: 'Alice', address: '0x1' }],
      safes: [{ address: '0x2', chainId: '1' }],
      activeMembers: [{ id: '1' }],
      invitedMembers: [{ id: '2' }],
    })

    render(<SetupWidget />)

    expect(screen.queryByText('Set up your Workspace')).not.toBeInTheDocument()
  })

  it('still renders when only some setup steps are completed', () => {
    setStepData({ addressBook: [{ name: 'Alice', address: '0x1' }], safes: [{ address: '0x2', chainId: '1' }] })

    render(<SetupWidget />)

    expect(screen.getByText('Set up your Workspace')).toBeInTheDocument()
  })

  it('disables click on completed steps', () => {
    setStepData({ addressBook: [{ name: 'Alice', address: '0x1' }], safes: [{ address: '0x2', chainId: '1' }] })

    render(<SetupWidget />)

    fireEvent.click(screen.getByText('Import your address book'))

    expect(screen.queryByTestId('import-address-book-dialog')).not.toBeInTheDocument()
  })
})
