import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { SpacesEnhancedSidebar } from '../SpacesEnhancedSidebar'

const mockUseSidebarHydrated = vi.fn()
const mockUseAppSelector = vi.fn()
const mockUseCurrentSpaceId = vi.fn()
const mockUseRouter = vi.fn()
const mockUseIsSpaceRoute = vi.fn()
const mockUseUsersGetWithWalletsV1Query = vi.fn()
const mockUseSpacesGetV1Query = vi.fn()
const mockGetNonDeclinedSpaces = vi.fn()
const mockUseSidebar = vi.fn()
const mockUseIsQualifiedSafe = vi.fn()

vi.mock('@safe-global/views/components/ui/sidebar', () => ({
  SidebarProvider: ({ children }: { children: ReactNode }) => <div data-testid="sidebar-provider">{children}</div>,
  useSidebar: () => mockUseSidebar(),
  Sidebar: ({ children, 'data-testid': testId }: { children: ReactNode; 'data-testid'?: string }) => (
    <div data-testid={testId}>{children}</div>
  ),
  SidebarHeader: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SidebarContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SidebarFooter: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SidebarGroup: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SidebarGroupContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SidebarMenu: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SidebarMenuItem: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))

vi.mock('../../../components/Sidebar/SidebarTopBar/SidebarTopBar', () => ({
  SidebarTopBar: () => <div data-testid="sidebar-top-bar" />,
}))

vi.mock('@/hooks/useIsHydrated', () => ({
  useIsHydrated: () => mockUseSidebarHydrated(),
}))

vi.mock('@/store', () => ({
  useAppSelector: (...args: unknown[]) => mockUseAppSelector(...args),
}))

vi.mock('../../hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: () => mockUseCurrentSpaceId(),
}))

vi.mock('../../hooks/useIsQualifiedSafe', () => ({
  default: () => mockUseIsQualifiedSafe(),
}))

vi.mock('next/router', () => ({
  useRouter: () => mockUseRouter(),
}))

vi.mock('@/hooks/useIsSpaceRoute', () => ({
  useIsSpaceRoute: () => mockUseIsSpaceRoute(),
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/users', () => ({
  useUsersGetWithWalletsV1Query: (...args: unknown[]) => mockUseUsersGetWithWalletsV1Query(...args),
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  cgwApi: {},
  useSpacesGetV1Query: (...args: unknown[]) => mockUseSpacesGetV1Query(...args),
}))

vi.mock('../../../utils', () => ({
  getNonDeclinedSpaces: (...args: unknown[]) => mockGetNonDeclinedSpaces(...args),
}))

vi.mock('@/hooks/useDarkMode', () => ({
  useDarkMode: () => false,
}))

vi.mock('../../../components/Sidebar', () => ({
  EnhancedSidebar: ({ type, selectedSpace }: { type: string; selectedSpace?: { name: string } }) => (
    <div data-testid="enhanced-sidebar">{`${type}:${selectedSpace?.name ?? ''}`}</div>
  ),
}))

describe('SpacesEnhancedSidebar', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    mockUseSidebar.mockReturnValue({ open: true })
    mockUseAppSelector.mockReturnValue(true)
    mockUseCurrentSpaceId.mockReturnValue('1')
    mockUseRouter.mockReturnValue({ query: { spaceId: '1' } })
    mockUseIsSpaceRoute.mockReturnValue(true)
    mockUseUsersGetWithWalletsV1Query.mockReturnValue({ currentData: { id: 1 } })
    mockUseSpacesGetV1Query.mockReturnValue({ currentData: [{ id: 1, uuid: '1', name: 'Core Space' }] })
    mockGetNonDeclinedSpaces.mockReturnValue([{ id: 1, uuid: '1', name: 'Core Space' }])
    mockUseIsQualifiedSafe.mockReturnValue(false)
  })

  it('renders the skeleton until hydration completes', () => {
    mockUseSidebarHydrated.mockReturnValue(false)

    render(<SpacesEnhancedSidebar />)

    expect(screen.getByTestId('sidebar-provider')).toBeInTheDocument()
    expect(screen.getByTestId('sidebar-skeleton')).toBeInTheDocument()
    expect(screen.queryByTestId('enhanced-sidebar')).not.toBeInTheDocument()
  })

  it('replaces the skeleton with the sidebar after hydration', () => {
    mockUseSidebarHydrated.mockReturnValue(true)

    render(<SpacesEnhancedSidebar />)

    expect(screen.queryByTestId('sidebar-skeleton')).not.toBeInTheDocument()
    expect(screen.getByTestId('enhanced-sidebar')).toBeInTheDocument()
  })

  it('renders spaces variant after hydration when on a space route', () => {
    mockUseSidebarHydrated.mockReturnValue(true)
    mockUseIsSpaceRoute.mockReturnValue(true)

    render(<SpacesEnhancedSidebar />)

    expect(screen.getByTestId('enhanced-sidebar')).toHaveTextContent('spaces:Core Space')
  })

  it('renders safe variant after hydration when not on a space route', () => {
    mockUseSidebarHydrated.mockReturnValue(true)
    mockUseIsSpaceRoute.mockReturnValue(false)
    mockUseRouter.mockReturnValue({ query: { spaceId: '1' } })

    render(<SpacesEnhancedSidebar />)

    expect(screen.getByTestId('enhanced-sidebar')).toHaveTextContent('safe:Core Space')
  })

  it('renders back to space when qualified safe has no spaceId in query', () => {
    mockUseSidebarHydrated.mockReturnValue(true)
    mockUseIsSpaceRoute.mockReturnValue(false)
    mockUseRouter.mockReturnValue({ query: {} })
    mockUseIsQualifiedSafe.mockReturnValue(true)

    render(<SpacesEnhancedSidebar />)

    expect(screen.getByTestId('enhanced-sidebar')).toHaveTextContent('safe:Core Space')
  })
})

describe('SidebarStateReporter', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseSidebarHydrated.mockReturnValue(false)
    mockUseAppSelector.mockReturnValue(false)
    mockUseCurrentSpaceId.mockReturnValue(undefined)
    mockUseRouter.mockReturnValue({ query: {} })
    mockUseIsSpaceRoute.mockReturnValue(false)
    mockUseUsersGetWithWalletsV1Query.mockReturnValue({})
    mockUseSpacesGetV1Query.mockReturnValue({})
    mockGetNonDeclinedSpaces.mockReturnValue([])
    mockUseIsQualifiedSafe.mockReturnValue(false)
  })

  it('calls onOpenChange with true when sidebar is open', () => {
    mockUseSidebar.mockReturnValue({ open: true })
    const onOpenChange = vi.fn()

    render(<SpacesEnhancedSidebar onOpenChange={onOpenChange} />)

    expect(onOpenChange).toHaveBeenCalledWith(true)
  })

  it('calls onOpenChange with false when sidebar is collapsed', () => {
    mockUseSidebar.mockReturnValue({ open: false })
    const onOpenChange = vi.fn()

    render(<SpacesEnhancedSidebar onOpenChange={onOpenChange} />)

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('does not throw when onOpenChange is not provided', () => {
    mockUseSidebar.mockReturnValue({ open: true })

    expect(() => render(<SpacesEnhancedSidebar />)).not.toThrow()
  })
})
