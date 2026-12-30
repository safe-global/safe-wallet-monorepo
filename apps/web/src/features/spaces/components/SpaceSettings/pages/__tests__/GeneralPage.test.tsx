import type * as UseSpaceMembersModule from '../../../../public/hooks/useSpaceMembers'
import { render, screen } from '@/tests/test-utils'
import { FEATURES } from '@safe-global/utils/utils/chains'
import GeneralPage from '../GeneralPage'

const mockUseSpaceMembersByStatus = vi.fn()
const mockUseIsAdmin = vi.fn()
const mockUseHasFeature = vi.fn()

vi.mock('@/hooks/useChains', () => ({
  useHasFeature: (feature: FEATURES) => mockUseHasFeature(feature),
}))

vi.mock('../../sections/CurrencySection/CurrencySection', () => ({
  default: () => <div data-testid="currency-section" />,
}))

vi.mock('../../../../public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: () => 'space-uuid',
}))
vi.mock('../../../../public/hooks/useSpaceMembers', async () => {
  const actualUseSpaceMembers = await vi.importActual<typeof UseSpaceMembersModule>(
    '../../../../public/hooks/useSpaceMembers',
  )
  return {
    ...actualUseSpaceMembers,
    useSpaceMembersByStatus: () => mockUseSpaceMembersByStatus(),
    useIsAdmin: () => mockUseIsAdmin(),
  }
})

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  cgwApi: {},
  useSpacesGetOneV1Query: () => ({ currentData: undefined }),
}))

vi.mock('../../sections/IdentitySection', () => ({
  default: () => <div data-testid="identity-section" />,
}))

vi.mock('../../sections/AppearanceSection', () => ({
  default: () => <div data-testid="appearance-section" />,
}))

vi.mock('../../sections/DangerZoneSection', () => ({
  default: () => <div data-testid="danger-zone-section" />,
}))

vi.mock('../../../WorkspaceTour/WorkspaceTourSection', () => ({
  default: () => <div data-testid="workspace-tour-section" />,
}))

vi.mock('@/features/oidc-auth/public/components/WorkspaceTwoFactorSection', () => ({
  default: ({ members, spaceId, isAdmin }: { members: { id: number }[]; spaceId?: string; isAdmin?: boolean }) => (
    <div data-testid="workspace-2fa-section">{`${members.length}:${spaceId}:${isAdmin}`}</div>
  ),
}))

describe('GeneralPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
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
