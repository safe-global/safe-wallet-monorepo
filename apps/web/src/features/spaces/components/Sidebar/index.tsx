import { useEffect, type ReactElement } from 'react'
import { Sidebar, SidebarHeader } from '@safe-global/views/components/ui/sidebar'
import { cn } from '@safe-global/views/utils/cn'
import css from './styles.module.css'
import { SidebarTopBar } from './SidebarTopBar/SidebarTopBar'
import { getSidebarVariant } from './variants'
import { SpacesSidebarContent } from './variants/SpacesSidebarContent/SpacesSidebarContent'
import { SidebarCommonFooter } from './SidebarCommonFooter/SidebarCommonFooter'
import type { SpaceSelectorProps } from '@safe-global/views/features/spaces/components/Sidebar/types'
import type { SidebarVariantType } from './variants'
import { ShellSidebarContent } from './unified/ShellSidebarContent'
import { ShellFooterTop } from './unified/TrialCard'
import { SidebarBrand } from './unified/ShellBrand'
import { ScenarioBar } from './unified/ScenarioBar'
import { syncSwitchFromUrl, useIsPrototypeOn, useScenario } from './unified/scenario'
import { useIsUnifiedShell } from '../../public/hooks/useIsUnifiedShell'
import { useIsBelowMd } from '@/hooks/useMediaQuery'
import { isInWorkspace, MOCK_SPACE_ID, WORKSPACE_NAMES } from './unified/fixtures'

interface SidebarProps extends SpaceSelectorProps {
  type: SidebarVariantType
  isLoading?: boolean
  contained?: boolean
}

const SIDEBAR_CONTAINER_CLASSNAME = '!p-0 border-r-0 group-data-[side=left]:border-r-0'
// No divider between the sidebar and the content: the panel is delimited by its own surface colour
// (--sidebar: white in light, #121312 in dark) against the page background. `ring-0` still cancels
// the floating variant's ring in ui/sidebar.tsx so no edge comes back that way. Radius is dev's 12px.
const SIDEBAR_INNER_CLASSNAME =
  'rounded-[0_12px_12px_0] group-data-[variant=floating]:rounded-[0_12px_12px_0] shadow-none group-data-[variant=floating]:ring-0'

// Under the prototype's app bar: starts below it and squares off against it.
const SHELL_CONTAINER_CLASSNAME = 'top-(--topbar-height) h-[calc(100svh-var(--topbar-height))]'
const SHELL_INNER_CLASSNAME =
  'rounded-none group-data-[variant=floating]:rounded-none shadow-none group-data-[variant=floating]:ring-0'

export const EnhancedSidebar = ({
  type,
  spaceInitial,
  selectedSpace,
  spaces,
  isLoading = false,
  contained = false,
}: SidebarProps): ReactElement => {
  useEffect(() => syncSwitchFromUrl(window.location.search), [])
  // Design prototype, off in production builds: `?proto=sidebar` adds the state bar and the Safe filter layout.
  const isPrototype = useIsPrototypeOn()
  const isShell = useIsUnifiedShell()
  const [scenario] = useScenario()
  const isNarrow = useIsBelowMd()
  const Variant = getSidebarVariant(type)

  if (isShell) {
    const isWhitePage = scenario.surface === 'whitePage'
    // White page on desktop has a status bar, which takes the sync state and the developer tools.
    const hasStatusBar = isWhitePage && !contained && !isNarrow
    return (
      <Sidebar
        collapsible="icon"
        variant="floating"
        contained={contained}
        containerClassName={cn(
          SIDEBAR_CONTAINER_CLASSNAME,
          !contained && (isWhitePage ? 'top-0 h-svh' : SHELL_CONTAINER_CLASSNAME),
        )}
        innerClassName={cn(SHELL_INNER_CLASSNAME, isWhitePage && [css.whitePageChrome, css.whitePageSidebar])}
        data-testid="sidebar-container"
      >
        {isWhitePage && !contained && <SidebarBrand />}
        <ShellSidebarContent />
        <SidebarCommonFooter
          isSafeSidebar
          hideDarkMode
          top={<ShellFooterTop />}
          className={cn(css.refined, css.refinedFooter, hasStatusBar && css.footerAboveStatus)}
          hasWhatsNewRow
          hideApi
          hideIndexingStatus={hasStatusBar}
          hideDeveloperTools={hasStatusBar}
        />
        <ScenarioBar />
      </Sidebar>
    )
  }

  // Today in the prototype's Workspace: the mock Workspace stands in for the signed-in one.
  const mockSpace =
    isPrototype && isInWorkspace(scenario)
      ? { uuid: MOCK_SPACE_ID, name: WORKSPACE_NAMES[scenario.tier], safeCount: scenario.safes }
      : undefined
  const space = mockSpace ?? selectedSpace
  const variantProps = {
    spaceInitial: mockSpace ? mockSpace.name.charAt(0) : spaceInitial,
    selectedSpace: space,
    spaces: mockSpace ? [mockSpace] : spaces,
    isLoading,
  }

  return (
    <Sidebar
      collapsible="icon"
      variant="floating"
      contained={contained}
      containerClassName={SIDEBAR_CONTAINER_CLASSNAME}
      innerClassName={SIDEBAR_INNER_CLASSNAME}
      data-testid="sidebar-container"
    >
      <SidebarHeader>
        <SidebarTopBar />
      </SidebarHeader>

      {mockSpace && type === 'spaces' ? (
        <SpacesSidebarContent
          {...variantProps}
          prototype={{
            // The real Workspace pages need sign-in, so the mock member's items stay enabled.
            getLink: (item) => ({ pathname: item.href, query: { spaceId: MOCK_SPACE_ID } }),
          }}
        />
      ) : (
        <Variant {...variantProps} />
      )}
      <SidebarCommonFooter isSafeSidebar={type === 'safe'} />
      {isPrototype && <ScenarioBar />}
    </Sidebar>
  )
}
