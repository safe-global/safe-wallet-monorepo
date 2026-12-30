import type * as UseSpaceMembersModule from '../../../../public/hooks/useSpaceMembers'
import { render, screen, fireEvent } from '@testing-library/react'
import AccountPage from '../AccountPage'

const mockUseCurrentMemberProfile = vi.fn()

vi.mock('../../../../public/hooks/useSpaceMembers', async () => {
  const actualUseSpaceMembers = await vi.importActual<typeof UseSpaceMembersModule>(
    '../../../../public/hooks/useSpaceMembers',
  )
  return {
    ...actualUseSpaceMembers,
    useCurrentMemberProfile: () => mockUseCurrentMemberProfile(),
    MemberStatus: { INVITED: 'INVITED', ACTIVE: 'ACTIVE', DECLINED: 'DECLINED' },
    getMemberDisplayName: (member: { alias?: string | null; name: string }) => member.alias || member.name,
  }
})

vi.mock('@/features/oidc-auth/public/components/SwitchAuthenticatorSection', () => ({
  default: () => <div data-testid="switch-authenticator-section" />,
}))
vi.mock('@/features/oidc-auth/public/components/WalletTwoFactorSection', () => ({
  default: () => <div data-testid="wallet-2fa-section" />,
}))

vi.mock('@/hooks/useLogout', () => ({
  default: () => ({ logout: vi.fn() }),
}))

vi.mock('@/services/analytics', () => ({
  trackEvent: vi.fn(),
}))

vi.mock('../../../MembersList/EditMemberDialog', () => ({
  default: () => <div data-testid="edit-member-dialog" />,
}))

const activeMembership = {
  id: 1,
  name: 'Alice',
  alias: null,
  role: 'ADMIN',
  status: 'ACTIVE',
  user: { id: 1, status: 'ACTIVE', email: null },
}

describe('AccountPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseCurrentMemberProfile.mockReturnValue({
      membership: activeMembership,
      signerAddress: undefined,
      email: undefined,
      isLoading: false,
    })
  })

  it('shows the display name (alias over name)', () => {
    mockUseCurrentMemberProfile.mockReturnValue({
      membership: { ...activeMembership, alias: 'Alice Admin' },
      isLoading: false,
    })

    render(<AccountPage />)

    expect(screen.getByText('Alice Admin')).toBeInTheDocument()
  })

  it('opens the edit dialog from the edit affordance', () => {
    render(<AccountPage />)

    expect(screen.queryByTestId('edit-member-dialog')).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId('settings-edit-name'))

    expect(screen.getByTestId('edit-member-dialog')).toBeInTheDocument()
  })

  it('does not render the edit affordance when not signed in', () => {
    mockUseCurrentMemberProfile.mockReturnValue({ membership: undefined, isLoading: false })

    render(<AccountPage />)

    expect(screen.queryByTestId('settings-edit-name')).not.toBeInTheDocument()
  })
})
