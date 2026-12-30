import type { Mock } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SidebarTopBar } from '../SidebarTopBar'
import { AppRoutes } from '@/config/routes'

const mockUseRouter = vi.fn()
const mockUseSafeAddressFromUrl = vi.fn()
const mockUseIsSpaceRoute = vi.fn()

vi.mock('next/router', () => ({
  useRouter: () => mockUseRouter(),
}))

vi.mock('@/hooks/useSafeAddressFromUrl', () => ({
  useSafeAddressFromUrl: () => mockUseSafeAddressFromUrl(),
}))

const mockUseIsSafeProEnabled = vi.fn()
vi.mock('@/hooks/useIsSafeProEnabled', () => ({ useIsSafeProEnabled: () => mockUseIsSafeProEnabled() }))
const mockPlans: { plan: { status: string } | null } = { plan: null }
vi.mock('../../../../hooks/useSpacePlan', () => ({ useSpacePlan: () => mockPlans }))
const mockSponsored = { isPro: false }
vi.mock('../../../../public/hooks/useSafeSponsoredTxs', () => ({ useSafeSponsoredTxs: () => mockSponsored }))

vi.mock('@/hooks/useIsSpaceRoute', () => ({
  useIsSpaceRoute: () => mockUseIsSpaceRoute(),
}))

vi.mock('@safe-global/views/components/ui/sidebar', () => ({
  SidebarTrigger: ({ className, 'data-testid': testId }: { className?: string; 'data-testid'?: string }) => (
    <button data-testid={testId} className={className}>
      Toggle
    </button>
  ),
  useSidebar: vi.fn(() => ({
    state: 'expanded',
  })),
}))

vi.mock('@/components/common/SafeLogo', () => {
  const MockSafeLogo = ({
    href,
    showHomeLabel,
    showProLockup,
    'data-testid': testId,
  }: {
    href?: string
    showHomeLabel?: boolean
    showProLockup?: boolean
    'data-testid'?: string
  }) => (
    <a
      data-testid={testId}
      href={href}
      data-home-label={String(Boolean(showHomeLabel))}
      data-pro-lockup={String(Boolean(showProLockup))}
    />
  )
  MockSafeLogo.displayName = 'SafeLogo'
  return { default: MockSafeLogo }
})

describe('SidebarTopBar', () => {
  beforeEach(async () => {
    mockPlans.plan = null
    mockSponsored.isPro = false
    vi.clearAllMocks()
    mockUseRouter.mockReturnValue({ pathname: AppRoutes.welcome.accounts })
    mockUseSafeAddressFromUrl.mockReturnValue('')
    mockUseIsSpaceRoute.mockReturnValue(false)
    mockUseIsSafeProEnabled.mockReturnValue(true)
    const { useSidebar } = await import('@safe-global/views/components/ui/sidebar')
    ;(useSidebar as Mock).mockReturnValue({ state: 'expanded' })
  })

  it('renders all required elements', () => {
    render(<SidebarTopBar />)

    expect(screen.getByTestId('sidebar-top-bar')).toBeInTheDocument()
    expect(screen.getByTestId('logo-container')).toBeInTheDocument()
    expect(screen.getByTestId('sidebar-trigger')).toBeInTheDocument()
  })

  it('exposes the expanded sidebar state on the top bar', async () => {
    const { useSidebar } = await import('@safe-global/views/components/ui/sidebar')
    ;(useSidebar as Mock).mockReturnValue({ state: 'expanded' })

    render(<SidebarTopBar />)

    expect(screen.getByTestId('sidebar-top-bar')).toHaveAttribute('data-sidebar-state', 'expanded')
  })

  it('exposes the collapsed sidebar state on the top bar', async () => {
    const { useSidebar } = await import('@safe-global/views/components/ui/sidebar')
    ;(useSidebar as Mock).mockReturnValue({ state: 'collapsed' })

    render(<SidebarTopBar />)

    expect(screen.getByTestId('sidebar-top-bar')).toHaveAttribute('data-sidebar-state', 'collapsed')
  })

  it('links the logo to the accounts view outside a safe or space', () => {
    mockUseRouter.mockReturnValue({ pathname: AppRoutes.welcome.spaces })

    render(<SidebarTopBar />)

    expect(screen.getByTestId('logo-container')).toHaveAttribute('href', AppRoutes.welcome.accounts)
  })

  it('shows the Home label pill linking to /welcome/accounts on an individual safe', () => {
    mockUseRouter.mockReturnValue({ pathname: AppRoutes.home })
    mockUseSafeAddressFromUrl.mockReturnValue('0x1234567890abcdef1234567890abcdef12345678')

    render(<SidebarTopBar />)

    const logo = screen.getByTestId('logo-container')
    expect(logo).toHaveAttribute('data-home-label', 'true')
    expect(logo).toHaveAttribute('href', AppRoutes.welcome.accounts)
  })

  it('keeps the dev logo and its link to My accounts until Safe Pro is live', () => {
    mockUseIsSafeProEnabled.mockReturnValue(false)
    mockUseRouter.mockReturnValue({ pathname: AppRoutes.spaces.index })
    mockUseIsSpaceRoute.mockReturnValue(true)
    mockPlans.plan = { status: 'active' }

    render(<SidebarTopBar />)

    const logo = screen.getByTestId('logo-container')
    expect(logo).toHaveAttribute('href', AppRoutes.welcome.accounts)
    expect(logo).toHaveAttribute('data-pro-lockup', 'false')
  })

  it('shows the Home label pill inside a space route, linking back to the Workspaces list', () => {
    mockUseRouter.mockReturnValue({ pathname: AppRoutes.spaces.index })
    mockUseIsSpaceRoute.mockReturnValue(true)

    render(<SidebarTopBar />)

    const logo = screen.getByTestId('logo-container')
    expect(logo).toHaveAttribute('data-home-label', 'true')
    expect(logo).toHaveAttribute('href', AppRoutes.welcome.spaces)
  })

  it('swaps the Home label for the PRO chip while the Workspace is on a plan, trial included', () => {
    mockUseRouter.mockReturnValue({ pathname: AppRoutes.spaces.index })
    mockUseIsSpaceRoute.mockReturnValue(true)
    mockPlans.plan = { status: 'trialing' }

    render(<SidebarTopBar />)

    expect(screen.getByTestId('logo-container')).toHaveAttribute('data-pro-lockup', 'true')
    expect(screen.getByTestId('logo-container')).toHaveAttribute('href', AppRoutes.welcome.spaces)

    mockPlans.plan = null
    render(<SidebarTopBar />)
    expect(screen.getAllByTestId('logo-container')[1]).toHaveAttribute('data-pro-lockup', 'false')
  })

  it('keeps the PRO chip on the pages of a Safe whose own Workspace is on a plan', () => {
    mockUseRouter.mockReturnValue({ pathname: AppRoutes.home })
    mockUseSafeAddressFromUrl.mockReturnValue('0x1234567890abcdef1234567890abcdef12345678')
    mockSponsored.isPro = true

    render(<SidebarTopBar />)

    const logo = screen.getByTestId('logo-container')
    expect(logo).toHaveAttribute('data-home-label', 'true')
    expect(logo).toHaveAttribute('data-pro-lockup', 'true')
    expect(logo).toHaveAttribute('href', AppRoutes.welcome.spaces)
  })

  it('ignores the last-used Workspace on a Safe that belongs to none', () => {
    mockUseRouter.mockReturnValue({ pathname: AppRoutes.home })
    mockUseSafeAddressFromUrl.mockReturnValue('0x1234567890abcdef1234567890abcdef12345678')
    mockPlans.plan = { status: 'active' }

    render(<SidebarTopBar />)

    const logo = screen.getByTestId('logo-container')
    expect(logo).toHaveAttribute('data-pro-lockup', 'false')
    expect(logo).toHaveAttribute('href', AppRoutes.welcome.accounts)
  })

  it('does not show the Home label pill when the sidebar is collapsed', async () => {
    const { useSidebar } = await import('@safe-global/views/components/ui/sidebar')
    ;(useSidebar as Mock).mockReturnValue({ state: 'collapsed' })
    mockUseSafeAddressFromUrl.mockReturnValue('0x1234567890abcdef1234567890abcdef12345678')

    render(<SidebarTopBar />)

    // Still links home, but as the plain logo (no room for the pill when collapsed).
    const logo = screen.getByTestId('logo-container')
    expect(logo).toHaveAttribute('data-home-label', 'false')
    expect(logo).toHaveAttribute('href', AppRoutes.welcome.accounts)
    expect(screen.queryByTestId('collapsed-pro-chip')).not.toBeInTheDocument()
  })

  it('stacks the PRO chip under the logo when collapsed on a Workspace with a plan', async () => {
    const { useSidebar } = await import('@safe-global/views/components/ui/sidebar')
    ;(useSidebar as Mock).mockReturnValue({ state: 'collapsed' })
    mockUseRouter.mockReturnValue({ pathname: AppRoutes.spaces.index })
    mockUseIsSpaceRoute.mockReturnValue(true)
    mockPlans.plan = { status: 'active' }

    render(<SidebarTopBar />)

    expect(screen.getByTestId('logo-container')).toHaveAttribute('data-home-label', 'false')
    expect(screen.getByTestId('logo-container')).toHaveAttribute('href', AppRoutes.welcome.spaces)
    expect(screen.getByTestId('collapsed-pro-chip')).toBeInTheDocument()
  })

  it('keeps the plain logo on the welcome accounts view (no safe, no space)', () => {
    mockUseRouter.mockReturnValue({ pathname: AppRoutes.welcome.accounts })

    render(<SidebarTopBar />)

    expect(screen.getByTestId('logo-container')).toHaveAttribute('data-home-label', 'false')
  })

  it('reads the safe address from the URL', () => {
    render(<SidebarTopBar />)

    expect(mockUseSafeAddressFromUrl).toHaveBeenCalled()
  })
})
