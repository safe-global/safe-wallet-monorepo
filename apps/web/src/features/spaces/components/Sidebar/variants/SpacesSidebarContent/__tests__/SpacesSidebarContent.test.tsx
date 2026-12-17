import { render, screen } from '@testing-library/react'
import { GeoblockingContext } from '@/components/common/GeoblockingProvider'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { SpacesSidebarContent } from '../SpacesSidebarContent'
import type {
  SpaceItem,
  ResolvedSidebarNavItem,
  ResolvedSidebarGroup,
} from '@safe-global/views/features/spaces/components/Sidebar/types'

const mockUseCurrentSpaceId = jest.fn()
const mockUseIsActiveMember = jest.fn()
const mockUseResolvedSidebarNav = jest.fn()
const mockUseHasFeature = jest.fn()
const mockUseIsSafeProAnnouncementEnabled = jest.fn<boolean, []>()
const mockUseIsSafeProEnabled = jest.fn<boolean, []>()
const mockUseDefiV1 = jest.fn()

jest.mock('@/features/earn/public/hooks/useDefiV1', () => ({
  useDefiV1: () => mockUseDefiV1(),
}))

jest.mock('../../../../../public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: () => mockUseCurrentSpaceId(),
}))

jest.mock('../../../../../public/hooks/useSpaceMembers', () => ({
  useIsActiveMember: jest.fn((spaceId) => mockUseIsActiveMember(spaceId)),
}))

jest.mock('@/hooks/useChains', () => ({
  useHasFeature: jest.fn((feature) => mockUseHasFeature(feature)),
}))

jest.mock('@/features/safe-pro-announcement/public/hooks/useIsSafeProAnnouncementEnabled', () => ({
  useIsSafeProAnnouncementEnabled: () => mockUseIsSafeProAnnouncementEnabled(),
}))

jest.mock('@/hooks/useIsSafeProEnabled', () => ({
  useIsSafeProEnabled: () => mockUseIsSafeProEnabled(),
}))

jest.mock('../../../hooks/useResolvedSidebarNav', () => ({
  useResolvedSidebarNav: jest.fn((main, setup, options) => mockUseResolvedSidebarNav(main, setup, options)),
}))

jest.mock('../../../config', () => ({
  spacesMainNavigation: [
    {
      icon: () => <div>Home</div>,
      label: 'Home',
      href: '/spaces',
    },
    {
      icon: () => <div>Transactions</div>,
      label: 'Transactions',
      href: '/spaces/transactions',
    },
    {
      icon: () => <div>Assets</div>,
      label: 'Assets',
      href: '/spaces/assets',
    },
    {
      icon: () => <div>Policies</div>,
      label: 'Policies',
      href: '/spaces/policies',
      activeMemberOnly: true,
    },
    {
      icon: () => <div>Activity</div>,
      label: 'Activity',
      href: '/spaces/activity',
      activeMemberOnly: true,
    },
    {
      icon: () => <div>Reports</div>,
      label: 'Reports',
      href: '/spaces/reports',
      activeMemberOnly: true,
    },
  ],
  spacesSetupGroup: {
    label: 'Setup',
    items: [
      {
        icon: () => <div>Pro</div>,
        label: 'Plans',
        href: '/spaces/plans',
      },
      {
        icon: () => <div>Team</div>,
        label: 'Team',
        href: '/spaces/members',
      },
      {
        icon: () => <div>Security</div>,
        label: 'Security',
        href: '/spaces/security',
        activeMemberOnly: true,
      },
    ],
  },
}))

jest.mock('../../SpacesSidebarVariant/SpacesSidebarVariant', () => ({
  SpacesSidebarVariant: ({
    mainNavItems,
    setupGroup,
  }: {
    mainNavItems: ResolvedSidebarNavItem[]
    setupGroup: ResolvedSidebarGroup
  }) => (
    <div>
      <div>Main items: {mainNavItems.length}</div>
      <div>Setup items: {setupGroup.items.length}</div>
    </div>
  ),
}))

describe('SpacesSidebarContent', () => {
  const mockSpace: SpaceItem = {
    uuid: 'uuid-1',
    name: 'Test Space',
    safeCount: 0,
  }

  const mockSpaces: SpaceItem[] = [
    { uuid: 'uuid-1', name: 'Space 1', safeCount: 0 },
    { uuid: 'uuid-2', name: 'Space 2', safeCount: 0 },
  ]

  const mockResolvedNavItems = {
    mainNavItems: [
      {
        icon: () => <div>Home</div>,
        label: 'Home',
        href: '/spaces',
        badge: 0,
        isActive: true,
        disabled: false,
        link: { pathname: '/spaces', query: { spaceId: '1' } },
      },
    ],
    setupGroup: {
      label: 'Setup',
      items: [
        {
          icon: () => <div>Team</div>,
          label: 'Team',
          href: '/spaces/members',
          badge: 0,
          isActive: false,
          disabled: false,
          link: { pathname: '/spaces/members', query: { spaceId: '1' } },
        },
      ],
    },
  }

  beforeEach(() => {
    jest.clearAllMocks()
    mockUseCurrentSpaceId.mockReturnValue('1')
    mockUseIsActiveMember.mockReturnValue(true)
    mockUseResolvedSidebarNav.mockReturnValue(mockResolvedNavItems)
    mockUseHasFeature.mockReturnValue(true)
    mockUseIsSafeProAnnouncementEnabled.mockReturnValue(true)
    mockUseIsSafeProEnabled.mockReturnValue(false)
    mockUseDefiV1.mockReturnValue(null)
  })

  it('adds Treasury after Home in the DeFi prototype, active on its workspace view', () => {
    mockUseDefiV1.mockReturnValue({ scope: 'workspace' })

    render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

    const [mainNav, , options] = mockUseResolvedSidebarNav.mock.calls[0]
    expect(mainNav.map((i: { label: string }) => i.label)).toEqual([
      'Home',
      'Treasury',
      'Transactions',
      'Assets',
      'Policies',
      'Activity',
      'Reports',
    ])
    expect(options.isItemActive({ href: '/spaces/treasury' }, '/spaces')).toBe(true)
    expect(options.isItemActive({ href: '/spaces' }, '/spaces')).toBe(false)
  })

  it('leaves Treasury out without the DeFi prototype', () => {
    render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

    const [mainNav] = mockUseResolvedSidebarNav.mock.calls[0]
    expect(mainNav.map((i: { label: string }) => i.label)).not.toContain('Treasury')
  })

  it('renders SpacesSidebarVariant with resolved navigation', () => {
    render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

    expect(screen.getByText(/Main items:/)).toBeInTheDocument()
    expect(screen.getByText(/Setup items:/)).toBeInTheDocument()
  })

  it('disables items requiring active membership when user is not active member', () => {
    mockUseIsActiveMember.mockReturnValue(false)

    render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

    const [, , options] = mockUseResolvedSidebarNav.mock.calls[0]
    expect(options.isItemDisabled({ activeMemberOnly: true })).toBe(true)
  })

  it('enables items requiring active membership when user is active member', () => {
    mockUseIsActiveMember.mockReturnValue(true)

    render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

    const [, , options] = mockUseResolvedSidebarNav.mock.calls[0]
    expect(options.isItemDisabled({ activeMemberOnly: true })).toBe(false)
  })

  it('generates links with current space ID', () => {
    mockUseCurrentSpaceId.mockReturnValue('123')

    render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

    const [, , options] = mockUseResolvedSidebarNav.mock.calls[0]
    const link = options.getLink({ href: '/spaces/members' })

    expect(link).toEqual({
      pathname: '/spaces/members',
      query: { spaceId: '123' },
    })
  })

  it('handles undefined selectedSpace', () => {
    mockUseIsActiveMember.mockReturnValue(false)

    render(<SpacesSidebarContent spaceInitial="T" selectedSpace={undefined} spaces={mockSpaces} />)

    expect(screen.getByText(/Main items:/)).toBeInTheDocument()
  })

  describe('SECURITY_HUB feature flag', () => {
    it('hides the Security entry when the flag is explicitly off', () => {
      mockUseHasFeature.mockReturnValue(false)

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [, setupGroup] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(setupGroup.items.map((i: { href: string }) => i.href)).toEqual(['/spaces/plans', '/spaces/members'])
    })

    it('keeps the Security entry while the flag is undefined (chain config still loading)', () => {
      mockUseHasFeature.mockReturnValue(undefined)

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [, setupGroup] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(setupGroup.items.map((i: { href: string }) => i.href)).toContain('/spaces/security')
    })

    it('keeps the Security entry when the flag is enabled', () => {
      mockUseHasFeature.mockReturnValue(true)

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [, setupGroup] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(setupGroup.items).toHaveLength(3)
    })
  })

  describe('Plans nav item', () => {
    const setupHrefs = () => {
      const [, setupGroup] = mockUseResolvedSidebarNav.mock.calls[0]
      return setupGroup.items.map((i: { href: string }) => i.href)
    }

    it.each([
      { name: 'Safe Pro is only announced', isAnnounced: true, isSafePro: false },
      { name: 'Safe Pro is only live', isAnnounced: false, isSafePro: true },
    ])('shows the Plans entry when $name', ({ isAnnounced, isSafePro }) => {
      mockUseIsSafeProAnnouncementEnabled.mockReturnValue(isAnnounced)
      mockUseIsSafeProEnabled.mockReturnValue(isSafePro)

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      expect(setupHrefs()).toContain('/spaces/plans')
    })

    it('hides the Plans entry when both Safe Pro flags are off', () => {
      mockUseIsSafeProAnnouncementEnabled.mockReturnValue(false)
      mockUseIsSafeProEnabled.mockReturnValue(false)

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      expect(setupHrefs()).toEqual(['/spaces/members', '/spaces/security'])
    })
  })

  describe('SPACE_AUDIT_LOG feature flag', () => {
    it('hides the Activity entry when the flag is explicitly off', () => {
      mockUseHasFeature.mockImplementation((feature) => feature !== FEATURES.SPACE_AUDIT_LOG)

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [mainNav] = mockUseResolvedSidebarNav.mock.calls[0]
      // The mocked config has Home + Transactions + Assets + Policies + Activity + Reports; Activity should be dropped.
      expect(mainNav.map((i: { href: string }) => i.href)).toEqual([
        '/spaces',
        '/spaces/transactions',
        '/spaces/assets',
        '/spaces/policies',
        '/spaces/reports',
      ])
    })

    it('keeps the Activity entry while the flag is undefined (chain config still loading)', () => {
      mockUseHasFeature.mockImplementation((feature) => (feature === FEATURES.SPACE_AUDIT_LOG ? undefined : true))

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [mainNav] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(mainNav).toHaveLength(6)
    })

    it('keeps the Activity entry when the flag is enabled', () => {
      mockUseHasFeature.mockReturnValue(true)

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [mainNav] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(mainNav).toHaveLength(6)
    })
  })

  describe('SPACE_TRANSACTIONS feature flag', () => {
    it('hides the Transactions entry when the flag is explicitly off', () => {
      mockUseHasFeature.mockImplementation((feature) => feature !== FEATURES.SPACE_TRANSACTIONS)

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [mainNav] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(mainNav.map((i: { href: string }) => i.href)).toEqual([
        '/spaces',
        '/spaces/assets',
        '/spaces/policies',
        '/spaces/activity',
        '/spaces/reports',
      ])
    })

    it('keeps the Transactions entry while the flag is undefined (chain config still loading)', () => {
      mockUseHasFeature.mockImplementation((feature) => (feature === FEATURES.SPACE_TRANSACTIONS ? undefined : true))

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [mainNav] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(mainNav.map((i: { href: string }) => i.href)).toContain('/spaces/transactions')
    })

    it('keeps the Transactions entry when the flag is enabled', () => {
      mockUseHasFeature.mockReturnValue(true)

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [mainNav] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(mainNav.map((i: { href: string }) => i.href)).toContain('/spaces/transactions')
    })
  })

  describe('WORKSPACE_REPORTS feature flag', () => {
    it('hides the Reports entry when the flag is explicitly off', () => {
      mockUseHasFeature.mockImplementation((feature) => feature !== FEATURES.WORKSPACE_REPORTS)

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [mainNav] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(mainNav.map((i: { href: string }) => i.href)).not.toContain('/spaces/reports')
    })

    it('keeps the Reports entry while the flag is undefined (chain config still loading)', () => {
      mockUseHasFeature.mockImplementation((feature) => (feature === FEATURES.WORKSPACE_REPORTS ? undefined : true))

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [mainNav] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(mainNav.map((i: { href: string }) => i.href)).toContain('/spaces/reports')
    })
  })

  describe('SPACE_ASSETS feature flag', () => {
    it('hides the Assets entry when the flag is explicitly off', () => {
      mockUseHasFeature.mockImplementation((feature) => feature !== FEATURES.SPACE_ASSETS)

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [mainNav] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(mainNav.map((i: { href: string }) => i.href)).not.toContain('/spaces/assets')
    })

    it('hides the Assets entry while the flag is undefined (chain config still loading)', () => {
      mockUseHasFeature.mockImplementation((feature) => (feature === FEATURES.SPACE_ASSETS ? undefined : true))

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [mainNav] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(mainNav.map((i: { href: string }) => i.href)).not.toContain('/spaces/assets')
    })

    it('shows the Assets entry when the flag is enabled', () => {
      mockUseHasFeature.mockReturnValue(true)

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [mainNav] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(mainNav.map((i: { href: string }) => i.href)).toContain('/spaces/assets')
    })
  })

  describe('POLICIES feature flag', () => {
    it('hides the Policies entry when the flag is explicitly off', () => {
      mockUseHasFeature.mockImplementation((feature) => feature !== FEATURES.POLICIES)

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [mainNav] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(mainNav.map((i: { href: string }) => i.href)).toEqual([
        '/spaces',
        '/spaces/transactions',
        '/spaces/assets',
        '/spaces/activity',
        '/spaces/reports',
      ])
    })

    it('keeps the Policies entry while the flag is undefined (chain config still loading)', () => {
      mockUseHasFeature.mockImplementation((feature) => (feature === FEATURES.POLICIES ? undefined : true))

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [mainNav] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(mainNav.map((i: { href: string }) => i.href)).toContain('/spaces/policies')
    })

    it('keeps the Policies entry when the flag is enabled', () => {
      mockUseHasFeature.mockReturnValue(true)

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [mainNav] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(mainNav.map((i: { href: string }) => i.href)).toContain('/spaces/policies')
    })

    it('leaves the Security and Activity gates untouched when only POLICIES is off', () => {
      mockUseHasFeature.mockImplementation((feature) => feature !== FEATURES.POLICIES)

      render(<SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />)

      const [mainNav, setupGroup] = mockUseResolvedSidebarNav.mock.calls[0]
      expect(mainNav.map((i: { href: string }) => i.href)).toContain('/spaces/activity')
      expect(setupGroup.items.map((i: { href: string }) => i.href)).toContain('/spaces/security')
    })
  })

  it('is unaffected by geoblocking — nav items remain visible when user is blocked', () => {
    render(
      <GeoblockingContext.Provider value={true}>
        <SpacesSidebarContent spaceInitial="T" selectedSpace={mockSpace} spaces={mockSpaces} />
      </GeoblockingContext.Provider>,
    )

    const [mainNav, setupGroup] = mockUseResolvedSidebarNav.mock.calls[0]
    expect(mainNav).toHaveLength(6)
    expect(setupGroup.items).toHaveLength(3)
  })
})
