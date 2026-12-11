import { useContext, useMemo, type ReactElement, type ReactNode } from 'react'
import { ArrowLeft, Plus, Search } from 'lucide-react'
import { motion } from 'motion/react'
import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@safe-global/views/components/ui/sidebar'
import { cn } from '@safe-global/views/utils/cn'
import { containerVariants, itemVariants } from '@safe-global/views/features/spaces/components/Sidebar/constants'
import { AppRoutes, UNDEPLOYED_SAFE_BLOCKED_ROUTES } from '@/config/routes'
import { GeoblockingContext } from '@/components/common/GeoblockingProvider'
import { useCurrentChain } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useQueuedTxsLength } from '@/hooks/useTxQueue'
import { isRouteEnabled } from '@/utils/chains'
import { useAppDispatch } from '@/store'
import { openGlobalSearch } from '@/features/global-search/public/store/globalSearchSlice'
import css from '../styles.module.css'
import { NavItem } from '../variants/NavItem/NavItem'
import { ConnectRows } from './ConnectRows'
import { NavSection } from './NavSection'
import { getNewLabel, NewMenu } from './NewMenu'
import { ProNavItem } from './ProNavItem'
import { RailTooltips } from './RailTooltips'
import { SafeItem } from './SafeItem'
import { SafeRows } from './SafeRows'
import { FREE_DEFI, FREE_MAIN, getShellLink, MONITOR, PRO_MAIN, SHELL_PAGES, type ShellPageKey } from './shellPages'
import { isSafeInPage } from './scenario'
import { useSafeRequest, useShell, type Shell } from './useShell'
import { WorkspaceSwitcher } from './WorkspaceSwitcher'

const GEOBLOCKED_ROUTES = [AppRoutes.bridge, AppRoutes.swap, AppRoutes.stake, AppRoutes.earn]

/** The production rules for one Safe's items: hidden by network or country, disabled until the Safe is activated. */
const useSafeItemRules = (hasSafe: boolean) => {
  const chain = useCurrentChain()
  const isBlockedCountry = useContext(GeoblockingContext)
  const { safe, safeLoaded } = useSafeInfo()
  const queueSize = useQueuedTxsLength()

  return {
    isHidden: (route: string | undefined): boolean => {
      if (!hasSafe || !route || !chain) return false
      if (isBlockedCountry && GEOBLOCKED_ROUTES.includes(route)) return true
      return !isRouteEnabled(route, chain)
    },
    isDisabled: (route: string | undefined): boolean =>
      hasSafe && safeLoaded && !safe.deployed && !!route && UNDEPLOYED_SAFE_BLOCKED_ROUTES.includes(route),
    queueSize: hasSafe ? queueSize : '',
  }
}

type ItemProps = {
  pageKey: ShellPageKey
  shell: Shell
  rules: ReturnType<typeof useSafeItemRules>
  /** In the workspace's main list, where a page may go by its workspace name. */
  isMain?: boolean
}

const ShellNavItem = ({ pageKey, shell, rules, isMain }: ItemProps): ReactElement | null => {
  const [, setSafeRequest] = useSafeRequest()
  const page = SHELL_PAGES[pageKey]
  const link = shell.getLink(pageKey)
  const label = (isMain && page.workspaceLabel) || page.label
  const icon = (isMain && page.workspaceIcon) || page.icon
  const isActive = shell.pageKey === pageKey

  if (link.kind === 'pickSafe') {
    return (
      <NavItem
        item={{
          id: pageKey,
          icon,
          label,
          isActive: false,
          disabled: false,
          onSelect: () => setSafeRequest({ page: pageKey, label }),
        }}
      />
    )
  }

  if (link.kind === 'preview') {
    return <ProNavItem page={page} label={label} href={link.href} isActive={isActive} role={shell.role} />
  }

  const isSafePage = link.href.pathname === page.safeRoute
  if (isSafePage && rules.isHidden(page.safeRoute)) return null

  const hasQueue = !!shell.safe && pageKey === 'transactions' && !!rules.queueSize
  const queueCount = Number(rules.queueSize)

  return (
    <NavItem
      item={{
        icon,
        label,
        href: link.href.pathname,
        link: hasQueue && isSafePage ? { ...link.href, pathname: AppRoutes.transactions.queue } : link.href,
        isActive,
        disabled: isSafePage && rules.isDisabled(page.safeRoute),
        badge: hasQueue ? queueCount || rules.queueSize : undefined,
      }}
    />
  )
}

/** The rows that are always there, above the sections that fold away. */
const NavGroup = ({ children }: { children: ReactNode }): ReactElement => (
  <motion.div variants={itemVariants}>
    <SidebarGroup className={css.sidebarGroup}>
      <SidebarGroupContent>
        <SidebarMenu className="gap-0.5">{children}</SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  </motion.div>
)

/** The Workspace's list as it reads with no Safe open, for the "In page" layout, where an open Safe keeps it. */
const useWorkspaceListShell = (shell: Shell, isKept: boolean): Shell =>
  useMemo(() => {
    if (!isKept) return shell
    const context = { ...shell.context, safe: undefined }
    return {
      ...shell,
      safe: undefined,
      pickedSafe: undefined,
      pageKey: undefined,
      context,
      getLink: (key: ShellPageKey) => getShellLink(key, context),
    }
  }, [shell, isKept])

/**
 * The shell's sidebar. An opened Safe swaps the list for the Safe's own, under a Back row. In the "In page" layouts the
 * Workspace or My accounts keeps its list, and the Safe's pages are tabs in the page.
 */
export const ShellSidebarContent = (): ReactElement => {
  const shell = useShell()
  const { isWorkspace, safe } = shell
  const rules = useSafeItemRules(!!safe)
  const keepsWorkspaceList = !!safe && isSafeInPage(shell.scenario)
  const listShell = useWorkspaceListShell(shell, keepsWorkspaceList)
  const isSafeLevel = !!safe && !keepsWorkspaceList
  const hasBack = isSafeLevel && shell.hasAllSafes
  const dispatch = useAppDispatch()
  const { state, isMobile } = useSidebar()
  const isRail = state === 'collapsed' && !isMobile
  const items = (keys: ShellPageKey[], isMain = false) =>
    keys.map((key) => <ShellNavItem key={key} pageKey={key} shell={listShell} rules={rules} isMain={isMain} />)

  const holdsPage = (keys: ShellPageKey[]) => !!listShell.pageKey && keys.includes(listShell.pageKey)

  // The same four pages everywhere. Below their plans the section folds away under one Pro chip.
  const isMonitorLocked = MONITOR.every((key) => listShell.getLink(key).kind === 'preview')
  const monitor = (
    <NavSection id="monitor" hasActive={holdsPage(MONITOR)} isLocked={isMonitorLocked}>
      {items(MONITOR)}
    </NavSection>
  )
  // New sits in the main list as a row with a border, so it reads as a button. It opens on hover, as before.
  const newRow = (
    <SidebarMenuItem className="mt-1">
      <NewMenu
        shell={shell}
        trigger={
          <SidebarMenuButton
            size="lg"
            className={cn('h-9 gap-3 border border-border', css.sidebarInteractive, css.sidebarNavItem)}
            data-testid="unified-new-btn"
          />
        }
      >
        <Plus aria-hidden />
        <span className="truncate group-data-[collapsible=icon]:hidden">{getNewLabel(shell)}</span>
      </NewMenu>
    </SidebarMenuItem>
  )
  const safeLists = (
    <>
      <NavGroup>
        {safe && (
          <SidebarMenuItem>
            <SafeItem shell={shell} />
          </SidebarMenuItem>
        )}
        {items(FREE_MAIN)}
        {newRow}
      </NavGroup>
      <NavSection id="defi" hasActive={holdsPage(FREE_DEFI)}>
        {items(FREE_DEFI)}
      </NavSection>
    </>
  )

  const connect = (
    <NavSection id="connect">
      <ConnectRows />
    </NavSection>
  )

  const lists = (): ReactElement =>
    isSafeLevel ? (
      <>
        {safeLists}
        {!isWorkspace && monitor}
        {connect}
      </>
    ) : (
      <>
        <NavGroup>
          <SidebarMenuItem>
            <WorkspaceSwitcher shell={listShell} />
          </SidebarMenuItem>
          {items(PRO_MAIN, true)}
          {newRow}
        </NavGroup>
        {monitor}
        <NavSection id="safes" count={shell.workspace.safes.length}>
          <SafeRows shell={shell} />
        </NavSection>
        {connect}
      </>
    )

  return (
    <SidebarContent className={cn('pt-3.5', css.refined)}>
      {isRail && <RailTooltips />}
      <motion.div key={isSafeLevel ? 'safe' : 'top'} variants={containerVariants} initial={false} animate="visible">
        {/* At the top level the Workspace row sits in the main list; this group is for the rail's search and a Safe's own rows. */}
        {(isRail || (isSafeLevel && !hasBack)) && (
          <motion.div variants={itemVariants} className="mb-4">
            <SidebarGroup className={css.sidebarGroup}>
              <SidebarMenu className="gap-2">
                {/* On the rail, search leaves the app bar and leads the icons. */}
                {isRail && (
                  <NavItem
                    item={{
                      id: 'search',
                      icon: Search,
                      label: 'Search',
                      isActive: false,
                      disabled: false,
                      testId: 'unified-rail-search',
                      onSelect: () => dispatch(openGlobalSearch()),
                    }}
                  />
                )}
                {!hasBack && isSafeLevel && (
                  <SidebarMenuItem>
                    <WorkspaceSwitcher shell={shell} />
                  </SidebarMenuItem>
                )}
                {/* The way back sits in the logo's place, except on the rail, which has no room for it there. */}
                {hasBack && isRail && (
                  <NavItem
                    item={{
                      id: 'back',
                      icon: ArrowLeft,
                      label: `Back to ${shell.workspace.name}`,
                      isActive: false,
                      disabled: false,
                      testId: 'unified-safe-back',
                      onSelect: () => void shell.pickSafe(shell.workspace.id, null),
                    }}
                  />
                )}
              </SidebarMenu>
            </SidebarGroup>
          </motion.div>
        )}

        {lists()}
      </motion.div>
    </SidebarContent>
  )
}
