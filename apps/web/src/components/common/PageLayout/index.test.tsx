import type * as UseFlowActivationGuardModule from '@/hooks/useRouterGuard/activationGuards/useFlowActivationGuard'
import { useEffect as mockUseEffect } from 'react'
import { render, screen } from '@testing-library/react'
import PageLayout from './index'
import { AppRoutes } from '@/config/routes'

vi.mock('@/components/common/Header/Topbar', () => {
  const MockTopbar = () => <div data-testid="topbar" />
  MockTopbar.displayName = 'Topbar'
  return { default: MockTopbar }
})

vi.mock('@/components/common/SafeLogo', () => {
  const MockSafeLogo = ({ href, 'data-testid': testId }: { href?: string; 'data-testid'?: string }) => (
    <a data-testid={testId ?? 'safe-logo'} href={href} />
  )
  MockSafeLogo.displayName = 'SafeLogo'
  return { default: MockSafeLogo }
})

// PageLayout only learns whether the sidebar is expanded or collapsed to its icon rail from this
// callback, so the stub has to report it for the collapsed offset to be reachable in a test.
let mockSidebarExpanded = true
vi.mock('./SideDrawer', () => {
  const MockSideDrawer = ({ onSidebarOpenChange }: { onSidebarOpenChange?: (open: boolean) => void }) => {
    mockUseEffect(() => {
      onSidebarOpenChange?.(mockSidebarExpanded)
    }, [onSidebarOpenChange])
    return <div data-testid="side-drawer" />
  }
  MockSideDrawer.displayName = 'SideDrawer'
  return { default: MockSideDrawer }
})

vi.mock('@/components/common/Footer', () => {
  const MockFooter = () => <div data-testid="footer" />
  MockFooter.displayName = 'Footer'
  return { default: MockFooter }
})

vi.mock('@/components/common/SafeLoadingError', () => {
  const MockSafeLoadingError = ({ children }: { children: React.ReactNode }) => <>{children}</>
  MockSafeLoadingError.displayName = 'SafeLoadingError'
  return { default: MockSafeLoadingError }
})

vi.mock('@/components/common/Breadcrumbs', () => {
  const MockBreadcrumbs = () => <div data-testid="breadcrumbs" />
  MockBreadcrumbs.displayName = 'Breadcrumbs'
  return { default: MockBreadcrumbs }
})

const mockUseIsSidebarRoute = vi.fn<(...args: []) => [boolean, boolean]>(() => [false, false])
vi.mock('@/hooks/useIsSidebarRoute', () => ({
  useIsSidebarRoute: () => mockUseIsSidebarRoute(),
}))

vi.mock('@/hooks/useIsSpaceRoute', () => ({
  useIsSpaceRoute: vi.fn(() => false),
}))

vi.mock('@/hooks/useParentSafe', () => ({
  useParentSafe: vi.fn(() => null),
}))

vi.mock('@/hooks/useRouterGuard', () => ({
  useRouterGuard: vi.fn(),
}))

vi.mock('@/hooks/useRouterGuard/activationGuards/useFlowActivationGuard', async () => {
  const actual = await vi.importActual<typeof UseFlowActivationGuardModule>(
    '@/hooks/useRouterGuard/activationGuards/useFlowActivationGuard',
  )
  return {
    ...actual,
    useFlowActivationGuard: vi.fn(),
  }
})

vi.mock('@/hooks/useKeyboardObserver/useKeyboardObserver', () => ({
  default: vi.fn(),
}))

vi.mock('@/hooks/useTopbarElevation', () => ({
  useIsTopbarElevated: vi.fn(() => false),
  useIsTopbarAboveOverlay: vi.fn(() => false),
}))

const mockUseSafeAddressFromUrl = vi.fn<(...args: []) => string>(() => '')
vi.mock('@/hooks/useSafeAddressFromUrl', () => ({
  useSafeAddressFromUrl: () => mockUseSafeAddressFromUrl(),
}))

const mockUseIsSignedIn = vi.fn(() => false)
vi.mock('@/hooks/useIsSignedIn', () => ({
  useIsSignedIn: () => mockUseIsSignedIn(),
}))

vi.mock('@/features/batching/public/components/BatchSidebar', () => ({ default: () => null }))
vi.mock('@/features/spaces/public/components/SelectSafeModal', () => ({ default: () => null }))
vi.mock('@/features/spaces/public/components/SafeWorkspaceSignInDialog', () => ({
  default: () => null,
}))
vi.mock('@/features/spaces/public/components/SafeWorkspaceChooserDialog', () => ({
  default: () => null,
}))
vi.mock('@/features/spaces/public/components/WorkspaceTour', () => ({ default: () => null }))

const STATIC_ROUTES = [AppRoutes.licenses, AppRoutes.imprint, AppRoutes.cookie]

const NON_STATIC_ROUTES = ['/home', '/balances', '/settings/setup', '/welcome/accounts']

describe('PageLayout', () => {
  beforeEach(() => {
    mockUseSafeAddressFromUrl.mockReturnValue('')
    mockUseIsSignedIn.mockReturnValue(false)
    mockUseIsSidebarRoute.mockReturnValue([false, false])
    mockSidebarExpanded = true
  })

  const renderLayout = (pathname: string) =>
    render(
      <PageLayout pathname={pathname}>
        <div data-testid="page-content" />
      </PageLayout>,
    )

  describe('static legal pages', () => {
    it.each(STATIC_ROUTES.map((r) => [r]))('renders SafeLogo on %s', (pathname) => {
      renderLayout(pathname)
      expect(screen.getByTestId('safe-logo')).toBeInTheDocument()
    })

    it.each(STATIC_ROUTES.map((r) => [r]))('does not render Topbar on %s', (pathname) => {
      renderLayout(pathname)
      expect(screen.queryByTestId('topbar')).not.toBeInTheDocument()
    })

    it('renders SafeLogo without an explicit href (defaults to /welcome/accounts)', () => {
      renderLayout(AppRoutes.licenses)
      // href default is handled inside SafeLogo itself — covered by SafeLogo unit tests
      expect(screen.getByTestId('safe-logo')).toBeInTheDocument()
    })
  })

  describe('non-static pages', () => {
    it.each(NON_STATIC_ROUTES.map((r) => [r]))('does not render SafeLogo on %s', (pathname) => {
      renderLayout(pathname)
      expect(screen.queryByTestId('safe-logo')).not.toBeInTheDocument()
    })

    it.each(NON_STATIC_ROUTES.map((r) => [r]))('renders Topbar on %s', (pathname) => {
      renderLayout(pathname)
      expect(screen.getByTestId('topbar')).toBeInTheDocument()
    })
  })

  // The Topbar carries the Safe logo and the wallet section on the welcome tabs,
  // so it must stay visible regardless of the auth state.
  describe('welcome pages topbar (/welcome/spaces, /welcome/accounts and /)', () => {
    it.each([[AppRoutes.welcome.spaces], [AppRoutes.welcome.accounts], [AppRoutes.index]])(
      'renders Topbar on %s when the user is signed in',
      (pathname) => {
        mockUseIsSignedIn.mockReturnValue(true)
        renderLayout(pathname)
        expect(screen.getByTestId('topbar')).toBeInTheDocument()
      },
    )

    it.each([[AppRoutes.welcome.spaces], [AppRoutes.welcome.accounts], [AppRoutes.index]])(
      'renders Topbar on %s when the user is signed out',
      (pathname) => {
        mockUseIsSignedIn.mockReturnValue(false)
        renderLayout(pathname)
        expect(screen.getByTestId('topbar')).toBeInTheDocument()
      },
    )
  })

  // The topbar is absolutely positioned, so it carries its own copy of the sidebar offset rather
  // than inheriting `.main`'s padding. Its modifier therefore has to toggle in lockstep with
  // `.main`'s: the logo sat 230px from the left on every route without a sidebar because the
  // topbar modifiers were dropped while `.main`'s were kept.
  describe('topbar sidebar offset', () => {
    const offsetState = (container: HTMLElement) => ({
      topbar: {
        noSidebar: Boolean(container.querySelector('.topbarNoSidebar')),
        collapsed: Boolean(container.querySelector('.topbarCollapsed')),
      },
      main: {
        noSidebar: Boolean(container.querySelector('.mainNoSidebar')),
        collapsed: Boolean(container.querySelector('.mainSidebarCollapsed')),
      },
    })

    const SIDEBAR_STATES: [string, boolean, boolean, { noSidebar: boolean; collapsed: boolean }][] = [
      ['no sidebar on the route', false, true, { noSidebar: true, collapsed: false }],
      ['sidebar expanded', true, true, { noSidebar: false, collapsed: false }],
      ['sidebar collapsed to the icon rail', true, false, { noSidebar: false, collapsed: true }],
    ]

    it.each(SIDEBAR_STATES)('offsets the topbar and the page content alike — %s', (_, isSidebarRoute, isExpanded) => {
      mockUseIsSidebarRoute.mockReturnValue([isSidebarRoute, false])
      mockSidebarExpanded = isExpanded

      const { topbar, main } = offsetState(renderLayout('/home').container)

      expect(topbar).toEqual(main)
    })

    it.each(SIDEBAR_STATES)('picks the %s offset', (_, isSidebarRoute, isExpanded, expected) => {
      mockUseIsSidebarRoute.mockReturnValue([isSidebarRoute, false])
      mockSidebarExpanded = isExpanded

      expect(offsetState(renderLayout('/home').container).topbar).toEqual(expected)
    })
  })

  describe('welcome background glow', () => {
    it.each([[AppRoutes.welcome.accounts], [AppRoutes.welcome.spaces]])(
      'applies the brand-green glow behind the content on %s',
      (pathname) => {
        const { container } = renderLayout(pathname)
        expect(container.querySelector('.welcomeGlow')).toBeInTheDocument()
      },
    )

    it.each([['/home'], ['/balances'], [AppRoutes.welcome.index]])('does not apply the glow on %s', (pathname) => {
      const { container } = renderLayout(pathname)
      expect(container.querySelector('.welcomeGlow')).not.toBeInTheDocument()
    })
  })
})
