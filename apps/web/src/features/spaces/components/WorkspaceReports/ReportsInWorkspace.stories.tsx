import type { CSSProperties, ReactNode } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import classnames from 'classnames'
import { ChartColumn } from 'lucide-react'
import { Sidebar, SidebarHeader, SidebarProvider } from '@safe-global/views/components/ui/sidebar'
import byPeriodStories from '@safe-global/views/features/spaces/components/Reports/ReportsByPeriod/ReportsByPeriodPage.stories'
import { ReportsByPeriodDemo } from '@safe-global/views/features/spaces/components/Reports/ReportsByPeriod/ReportsByPeriodPage.storyDemo'
import { ReportsPage } from '@safe-global/views/features/spaces/components/Reports/ReportsPage/ReportsPage'
import reportsPageStories from '@safe-global/views/features/spaces/components/Reports/ReportsPage/ReportsPage.stories'
import {
  DAY_ONE_CHART,
  DAY_ONE_ROWS,
  NOVEMBER,
} from '@safe-global/views/features/spaces/components/Reports/ReportsPage/ReportsPage.storyData'
import type {
  ResolvedSidebarGroup,
  ResolvedSidebarNavItem,
  SidebarItemConfig,
  SpaceItem,
} from '@safe-global/views/features/spaces/components/Sidebar/types'
import Topbar from '@/components/common/Header/Topbar'
import layoutCss from '@/components/common/PageLayout/styles.module.css'
import { AppRoutes } from '@/config/routes'
import { useCssHeightVar } from '@/hooks/useCssHeightVar'
import { useDarkMode } from '@/hooks/useDarkMode'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { MOCK_SPACE_ID } from '@/stories/mocks/ids'
import { spaceWithSafesHandler } from '@/stories/mocks/handlers'
import { spacesMainNavigation, spacesSetupGroup } from '../Sidebar/config'
import { SidebarCommonFooter } from '../Sidebar/SidebarCommonFooter/SidebarCommonFooter'
import { SidebarTopBar } from '../Sidebar/SidebarTopBar/SidebarTopBar'
import { SpacesSidebarVariant } from '../Sidebar/variants/SpacesSidebarVariant/SpacesSidebarVariant'

// The Reports entry and its route arrive with the page, later in the stack
const REPORTS: SidebarItemConfig = { icon: ChartColumn, label: 'Reports', href: '/spaces/reports' }

const toNavItem = (item: SidebarItemConfig): ResolvedSidebarNavItem => ({
  icon: item.icon,
  label: item.label,
  href: item.href,
  isActive: item.href === REPORTS.href,
  disabled: false,
  link: { pathname: item.href, query: { spaceId: MOCK_SPACE_ID } },
})

const MAIN_NAV = [...spacesMainNavigation, REPORTS].map(toNavItem)
const SETUP_GROUP: ResolvedSidebarGroup = { ...spacesSetupGroup, items: spacesSetupGroup.items.map(toNavItem) }
const SPACES: SpaceItem[] = [{ uuid: MOCK_SPACE_ID, name: 'Acme Treasury', safeCount: 4 }]

// As SideDrawer, SpacesEnhancedSidebar and EnhancedSidebar set them
const SIDEBAR_SIZE = { '--sidebar-width': 'min(230px, 100%)', '--sidebar-width-icon': '34px' } as CSSProperties
const SIDEBAR_CONTAINER = '!p-0 border-r-0 group-data-[side=left]:border-r-0'
const SIDEBAR_INNER =
  'rounded-[0_12px_12px_0] group-data-[variant=floating]:rounded-[0_12px_12px_0] shadow-none group-data-[variant=floating]:ring-0'

/** PageLayout's frame around a Workspace page, with Reports in the sidebar. */
const WorkspaceShell = ({ children }: { children: ReactNode }) => {
  const setTopbarNode = useCssHeightVar('--topbar-height')
  const scope = classnames('shadcn-scope', useDarkMode() && 'dark')
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-[1150]">
        <SidebarProvider style={SIDEBAR_SIZE} className={scope}>
          <Sidebar
            collapsible="icon"
            variant="floating"
            containerClassName={SIDEBAR_CONTAINER}
            innerClassName={SIDEBAR_INNER}
          >
            <SidebarHeader>
              <SidebarTopBar />
            </SidebarHeader>
            <SpacesSidebarVariant
              mainNavItems={MAIN_NAV}
              setupGroup={SETUP_GROUP}
              selectedSpace={SPACES[0]}
              spaces={SPACES}
            />
            <SidebarCommonFooter />
          </Sidebar>
        </SidebarProvider>
      </aside>
      {/* -m-6 undoes the padding the mock story puts around a story without a layout */}
      <div className={classnames(layoutCss.main, layoutCss.mainSpace, '-m-6')}>
        <div ref={setTopbarNode} className={layoutCss.topbar}>
          <Topbar />
        </div>
        <div className={layoutCss.content}>
          <main>
            <div className={scope}>{children}</div>
          </main>
        </div>
      </div>
    </>
  )
}

const setup = createMockStory({
  scenario: 'efSafe',
  wallet: 'owner',
  authenticated: true,
  // A Workspace route, so the top bar renders as it does in a Workspace
  pathname: AppRoutes.spaces.activity,
  query: { spaceId: MOCK_SPACE_ID },
  layout: 'none',
  shadcn: true,
})

/** The Reports view in the Workspace frame: the sidebar, the top bar and the page padding of the app. */
const meta = {
  title: 'Features/Spaces/Reports/ReportsInWorkspace',
  component: ReportsPage,
  args: { ...reportsPageStories.args, openRowId: NOVEMBER },
  render: (args) => <WorkspaceShell>{reportsPageStories.render(args)}</WorkspaceShell>,
  parameters: {
    ...setup.parameters,
    layout: 'fullscreen',
    msw: { handlers: [spaceWithSafesHandler, ...setup.handlers] },
  },
  decorators: [setup.decorator],
  tags: ['skip-visual-test'],
} satisfies Meta<typeof ReportsPage>

export default meta
type Story = StoryObj<typeof meta>

export const BySafeAccount: Story = { args: { openSafeLineIds: [`${NOVEMBER}|0x7443`] } }

export const ByAsset: Story = { args: { breakdownView: 'asset' } }

export const Closed: Story = { args: { openRowId: undefined } }

/** Prototype: one table. Grouped by month when the page opens. */
export const PrototypeByMonth: Story = {
  render: () => (
    <WorkspaceShell>
      <ReportsByPeriodDemo {...byPeriodStories.args} />
    </WorkspaceShell>
  ),
}

/** Prototype: the lines of one period, by Safe account. */
export const PrototypeBySafeAccount: Story = {
  render: () => (
    <WorkspaceShell>
      <ReportsByPeriodDemo {...byPeriodStories.args} groupBy="safeAccount" />
    </WorkspaceShell>
  ),
}

export const PrototypeByAsset: Story = {
  render: () => (
    <WorkspaceShell>
      <ReportsByPeriodDemo {...byPeriodStories.args} groupBy="asset" />
    </WorkspaceShell>
  ),
}

/** Prototype on the first day of Reports: Now is the only period, so the page opens by Safe account. */
export const PrototypeDayOne: Story = {
  render: () => (
    <WorkspaceShell>
      <ReportsByPeriodDemo {...byPeriodStories.args} groupBy="safeAccount" rows={DAY_ONE_ROWS} chart={DAY_ONE_CHART} />
    </WorkspaceShell>
  ),
}
