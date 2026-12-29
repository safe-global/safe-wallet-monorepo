import { render, screen } from '@/tests/test-utils'
import { FEATURES } from '@safe-global/utils/utils/chains'
import GeneralPage from '../GeneralPage'

const mockUseSpaceMembersByStatus = jest.fn()
const mockUseIsAdmin = jest.fn()
const mockUseHasFeature = jest.fn()

jest.mock('@/hooks/useChains', () => ({
  useHasFeature: (feature: FEATURES) => mockUseHasFeature(feature),
}))

jest.mock('../../sections/CurrencySection/CurrencySection', () => ({
  __esModule: true,
  default: () => <div data-testid="currency-section" />,
}))

jest.mock('../../../../public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: () => 'space-uuid',
}))
jest.mock('../../../../public/hooks/useSpaceMembers', () => ({
  get MemberStatus() {
    return jest.requireActual('../../../../public/hooks/useSpaceMembers').MemberStatus
  },
  get MEMBER_ALIAS_MAX_LENGTH() {
    return jest.requireActual('../../../../public/hooks/useSpaceMembers').MEMBER_ALIAS_MAX_LENGTH
  },
  get getMemberDisplayName() {
    return jest.requireActual('../../../../public/hooks/useSpaceMembers').getMemberDisplayName
  },
  get sanitizeMemberAlias() {
    return jest.requireActual('../../../../public/hooks/useSpaceMembers').sanitizeMemberAlias
  },
  get isAdmin() {
    return jest.requireActual('../../../../public/hooks/useSpaceMembers').isAdmin
  },
  get isActiveAdmin() {
    return jest.requireActual('../../../../public/hooks/useSpaceMembers').isActiveAdmin
  },
  get isInviteExpired() {
    return jest.requireActual('../../../../public/hooks/useSpaceMembers').isInviteExpired
  },
  get useCurrentMembership() {
    return jest.requireActual('../../../../public/hooks/useSpaceMembers').useCurrentMembership
  },
  get useCurrentMemberProfile() {
    return jest.requireActual('../../../../public/hooks/useSpaceMembers').useCurrentMemberProfile
  },
  get useIsActiveMember() {
    return jest.requireActual('../../../../public/hooks/useSpaceMembers').useIsActiveMember
  },
  get useIsInvited() {
    return jest.requireActual('../../../../public/hooks/useSpaceMembers').useIsInvited
  },
  useSpaceMembersByStatus: () => mockUseSpaceMembersByStatus(),
  useIsAdmin: () => mockUseIsAdmin(),
}))

jest.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  useSpacesGetOneV1Query: () => ({ currentData: undefined }),
}))

jest.mock('../../sections/IdentitySection', () => ({
  __esModule: true,
  default: () => <div data-testid="identity-section" />,
}))

jest.mock('../../sections/AppearanceSection', () => ({
  __esModule: true,
  default: () => <div data-testid="appearance-section" />,
}))

jest.mock('../../sections/DangerZoneSection', () => ({
  __esModule: true,
  default: () => <div data-testid="danger-zone-section" />,
}))

jest.mock('../../../WorkspaceTour/WorkspaceTourSection', () => ({
  __esModule: true,
  default: () => <div data-testid="workspace-tour-section" />,
}))

jest.mock('@/features/oidc-auth/public/components/WorkspaceTwoFactorSection', () => ({
  __esModule: true,
  default: ({ members, spaceId, isAdmin }: { members: { id: number }[]; spaceId?: string; isAdmin?: boolean }) => (
    <div data-testid="workspace-2fa-section">{`${members.length}:${spaceId}:${isAdmin}`}</div>
  ),
}))

describe('GeneralPage', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseSpaceMembersByStatus.mockReturnValue({ activeMembers: [{ id: 1 }, { id: 2 }], invitedMembers: [] })
    mockUseIsAdmin.mockReturnValue(true)
    mockUseHasFeature.mockReturnValue(false)
  })

  it('shows the currency section below the identity when Workspace reports are enabled', () => {
    mockUseHasFeature.mockImplementation((feature) => feature === FEATURES.WORKSPACE_REPORTS)

    render(<GeneralPage />)

    expect(screen.getByTestId('identity-section').nextElementSibling).toBe(screen.getByTestId('currency-section'))
  })

  it('hides the currency section while the Workspace reports flag is off or still loading', () => {
    mockUseHasFeature.mockReturnValue(undefined)

    render(<GeneralPage />)

    expect(screen.queryByTestId('currency-section')).not.toBeInTheDocument()
  })

  it('renders the workspace 2FA section with the active members of the current space', () => {
    render(<GeneralPage />)

    expect(screen.getByTestId('workspace-2fa-section')).toHaveTextContent('2:space-uuid:true')
  })

  it("passes the viewer's admin status through, so the CTA can adapt", () => {
    mockUseIsAdmin.mockReturnValue(false)

    render(<GeneralPage />)

    expect(screen.getByTestId('workspace-2fa-section')).toHaveTextContent('2:space-uuid:false')
  })

  it('keeps the 2FA section between identity and appearance', () => {
    render(<GeneralPage />)

    const sections = screen.getByTestId('settings-general-page').children

    expect(Array.from(sections).map((section) => section.getAttribute('data-testid'))).toEqual([
      'identity-section',
      'workspace-2fa-section',
      'appearance-section',
      'workspace-tour-section',
      'danger-zone-section',
    ])
  })

  it('offers the workspace tour just above the danger zone', () => {
    render(<GeneralPage />)

    const tourSection = screen.getByTestId('workspace-tour-section')

    expect(tourSection.nextElementSibling).toBe(screen.getByTestId('danger-zone-section'))
  })
})
