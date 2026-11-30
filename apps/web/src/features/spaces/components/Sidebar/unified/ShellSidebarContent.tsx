import { useContext, type ReactElement, type ReactNode } from 'react'
import { ArrowLeft, Plus } from 'lucide-react'
import { motion } from 'motion/react'
import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
} from '@safe-global/views/components/ui/sidebar'
import { Button } from '@safe-global/views/components/ui/button'
import { cn } from '@safe-global/views/utils/cn'
import { containerVariants, itemVariants } from '@safe-global/views/features/spaces/components/Sidebar/constants'
import { AppRoutes, UNDEPLOYED_SAFE_BLOCKED_ROUTES } from '@/config/routes'
import { GeoblockingContext } from '@/components/common/GeoblockingProvider'
import { useCurrentChain } from '@/hooks/useChains'
import { useIsBelowMd } from '@/hooks/useMediaQuery'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useQueuedTxsLength } from '@/hooks/useTxQueue'
import { isRouteEnabled } from '@/utils/chains'
import css from '../styles.module.css'
import { NavItem } from '../variants/NavItem/NavItem'
import { SidebarDeveloperGroup } from '../variants/SidebarDeveloperGroup/SidebarDeveloperGroup'
import { NavSection } from './NavSection'
import { getNewLabel, NewMenu } from './NewMenu'
import { ProNavItem } from './ProNavItem'
import { SafeItem } from './SafeItem'
import { SafeRows } from './SafeRows'
import {
  FREE_DEFI,
  FREE_MAIN,
  FREE_WORKSPACE,
  FREE_WORKSPACE_COMBINED,
  BY_JOB_MAIN,
  BY_JOB_MONITOR,
  PRO_MAIN,
  PRO_THIS_SAFE,
  PRO_WORKSPACE,
  SHELL_PAGES,
  type ShellPageKey,
} from './shellPages'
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
  /** A second page this row stands for. */
  also?: ShellPageKey
  isInLockedGroup?: boolean
}

const ShellNavItem = ({ pageKey, shell, rules, also, isInLockedGroup }: ItemProps): ReactElement | null => {
  const [, setSafeRequest] = useSafeRequest()
  const page = SHELL_PAGES[pageKey]
  const link = shell.getLink(pageKey)
  const label = also ? `${page.label}, ${SHELL_PAGES[also].label}` : page.label
  const isActive = shell.pageKey === pageKey || (!!also && shell.pageKey === also)

  if (link.kind === 'pickSafe') {
    return (
      <NavItem
        item={{
          id: pageKey,
          icon: page.icon,
          label,
          isActive: false,
          disabled: false,
          onSelect: () => setSafeRequest({ page: pageKey, label }),
        }}
      />
    )
  }

  if (link.kind === 'preview') {
    return (
      <ProNavItem
        page={page}
        label={label}
        what={also ? `${page.what} ${SHELL_PAGES[also].what}` : undefined}
        href={link.href}
        isActive={isActive}
        role={shell.role}
        safeName={shell.pickedSafe?.name ?? shell.workspace.safes[0]?.name ?? 'your Safe'}
        isInLockedGroup={isInLockedGroup}
      />
    )
  }

  const isSafePage = link.href.pathname === page.safeRoute
  if (isSafePage && rules.isHidden(page.safeRoute)) return null

  const hasQueue = isSafePage && pageKey === 'transactions' && !!rules.queueSize
  const queueCount = Number(rules.queueSize)

  return (
    <NavItem
      item={{
        icon: page.icon,
        label,
        href: link.href.pathname,
        link: hasQueue ? { ...link.href, pathname: AppRoutes.transactions.queue } : link.href,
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

/**
 * The shell's sidebar. An opened Safe swaps the workspace's list for the Safe's own, under a Back row.
 * With `safeNav: 'filter'` there is one list instead, narrowed by the picked Safe.
 */
export const ShellSidebarContent = (): ReactElement => {
  const shell = useShell()
  const { isWorkspace, hasPro, safe } = shell
  const rules = useSafeItemRules(!!safe)
  // With the workspace beside the logo, the app bar holds the switcher. Below 900 the bar has no logo, so it stays here.
  const isBelowMd = useIsBelowMd()
  const isSwitcherInBar = shell.scenario.brand === 'workspace' && !isBelowMd
  const isRefined = shell.scenario.sidebarStyle === 'refined'
  const hasOwnSafeSidebar = shell.scenario.safeNav === 'sidebar'
  const isSafeLevel = hasOwnSafeSidebar && !!safe
  const hasBack = isSafeLevel && shell.hasAllSafes
  const items = (keys: ShellPageKey[], isInLockedGroup = false) =>
    keys.map((key) => (
      <ShellNavItem key={key} pageKey={key} shell={shell} rules={rules} isInLockedGroup={isInLockedGroup} />
    ))

  const holdsPage = (keys: ShellPageKey[]) => !!shell.pageKey && keys.includes(shell.pageKey)

  const lockedWorkspace = (
    <NavSection id="workspace" isLocked hasActive={holdsPage([...FREE_WORKSPACE, ...FREE_WORKSPACE_COMBINED])}>
      {items(FREE_WORKSPACE, true)}
      <ShellNavItem
        isInLockedGroup
        pageKey={FREE_WORKSPACE_COMBINED[0]}
        also={FREE_WORKSPACE_COMBINED[1]}
        shell={shell}
        rules={rules}
      />
    </NavSection>
  )
  const isByJob = shell.scenario.grouping === 'byJob'
  const mainKeys = isByJob ? BY_JOB_MAIN : PRO_MAIN
  const monitor = (
    <NavSection id="monitor" isLocked={!hasPro} hasActive={holdsPage(BY_JOB_MONITOR)}>
      {items(BY_JOB_MONITOR, !hasPro)}
    </NavSection>
  )
  const workspaceGroup = !isWorkspace ? (
    lockedWorkspace
  ) : isByJob ? (
    monitor
  ) : (
    <NavSection id="workspace" isLocked={!hasPro} hasActive={holdsPage(PRO_WORKSPACE)}>
      {items(PRO_WORKSPACE, !hasPro)}
    </NavSection>
  )
  const safeLists = (
    <>
      <NavGroup>{items(FREE_MAIN)}</NavGroup>
      <NavSection id="defi" hasActive={holdsPage(FREE_DEFI)}>
        {items(FREE_DEFI)}
      </NavSection>
    </>
  )

  const lists = (): ReactElement => {
    if (isSafeLevel) {
      return (
        <>
          {safeLists}
          {!isWorkspace && lockedWorkspace}
        </>
      )
    }
    if (hasOwnSafeSidebar) {
      return (
        <>
          <NavGroup>{items(mainKeys)}</NavGroup>
          {isByJob && workspaceGroup}
          <NavSection id="safes" count={shell.workspace.safes.length}>
            <SafeRows shell={shell} />
          </NavSection>
          {!isByJob && workspaceGroup}
        </>
      )
    }
    if (isWorkspace) {
      return (
        <>
          <NavGroup>{items(mainKeys)}</NavGroup>
          {workspaceGroup}
          {safe && (
            <NavSection id="thisSafe" hasActive={holdsPage(PRO_THIS_SAFE)}>
              {items(PRO_THIS_SAFE)}
            </NavSection>
          )}
        </>
      )
    }
    return (
      <>
        {safeLists}
        {lockedWorkspace}
      </>
    )
  }

  return (
    <SidebarContent className={cn('pt-2', isRefined && css.refined)}>
      <motion.div
        key={isSafeLevel ? 'safe' : 'top'}
        variants={containerVariants}
        initial={isRefined ? false : 'hidden'}
        animate="visible"
      >
        <motion.div variants={itemVariants} className="mb-4">
          <SidebarGroup className={css.sidebarGroup}>
            <SidebarMenu className="gap-2">
              {!isSwitcherInBar && !hasBack && (
                <SidebarMenuItem>
                  <WorkspaceSwitcher shell={shell} />
                </SidebarMenuItem>
              )}
              {hasBack && (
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
              {safe && (
                <SidebarMenuItem>
                  <SafeItem shell={shell} isClearable={!hasBack} />
                </SidebarMenuItem>
              )}
              <SidebarMenuItem>
                <NewMenu
                  shell={shell}
                  trigger={
                    <Button
                      variant="outline"
                      size="lg"
                      data-testid="unified-new-btn"
                      // eslint-disable-next-line no-restricted-syntax -- sidebar action button: same skin as the production New transaction button
                      className="w-full font-semibold py-0 hover:bg-sidebar-accent dark:border-border dark:hover:bg-sidebar-accent group-data-[collapsible=icon]:size-9! group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:rounded-md group-data-[collapsible=icon]:bg-muted group-data-[collapsible=icon]:border-none group-data-[collapsible=icon]:shadow-none"
                    />
                  }
                >
                  <Plus className="size-4 shrink-0" />
                  <span className="group-data-[collapsible=icon]:hidden">{getNewLabel(shell)}</span>
                </NewMenu>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        </motion.div>

        {lists()}

        <SidebarDeveloperGroup />
      </motion.div>
    </SidebarContent>
  )
}
