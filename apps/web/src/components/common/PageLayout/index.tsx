import { useContext, useEffect, useState, type ReactElement } from 'react'
import classnames from 'classnames'
import Topbar from '@/components/common/Header/Topbar'
import SafeLogo from '@/components/common/SafeLogo'
import css from './styles.module.css'
import SafeLoadingError from '../SafeLoadingError'
import Footer from '../Footer'
import SideDrawer from './SideDrawer'
import { useIsSidebarRoute } from '@/hooks/useIsSidebarRoute'
import { TxModalContext } from '@/components/tx-flow'
import { AppRoutes } from '@/config/routes'
import Breadcrumbs from '@/components/common/Breadcrumbs'
import { useParentSafe } from '@/hooks/useParentSafe'
import { useRouterGuard, type ActivationGuard, type UseGuard } from '@/hooks/useRouterGuard'
import { useFlowActivationGuard } from '@/hooks/useRouterGuard/activationGuards/useFlowActivationGuard'
import useKeyboardObserver from '@/hooks/useKeyboardObserver/useKeyboardObserver'
import { useIsTopbarElevated, useIsTopbarAboveOverlay } from '@/hooks/useTopbarElevation'
import { useCssHeightVar } from '@/hooks/useCssHeightVar'
import { useIsBelowMd } from '@/hooks/useMediaQuery'
import BatchSidebar from '@/features/batching/public/components/BatchSidebar'
import SelectSafeModal from '@/features/spaces/public/components/SelectSafeModal'
import SafeWorkspaceSignInDialog from '@/features/spaces/public/components/SafeWorkspaceSignInDialog'
import SafeWorkspaceChooserDialog from '@/features/spaces/public/components/SafeWorkspaceChooserDialog'
import WorkspaceTour from '@/features/spaces/public/components/WorkspaceTour'
import UnifiedShellStandIn from '@/features/spaces/public/components/UnifiedShellStandIn'
import UnifiedSafeHeader from '@/features/spaces/public/components/UnifiedSafeHeader'
import { useIsMockWorkspacePage, useIsUnifiedShell } from '@/features/spaces/public/hooks/useIsUnifiedShell'

const STATIC_PAGE_ROUTES = [AppRoutes.licenses, AppRoutes.imprint, AppRoutes.cookie]

const NO_HEADER_ROUTES = [
  AppRoutes.welcome.index,
  AppRoutes.welcome.createSpace,
  AppRoutes.welcome.plan,
  AppRoutes.welcome.selectSafes,
  AppRoutes.welcome.inviteMembers,
  AppRoutes.welcome.survey,
  ...STATIC_PAGE_ROUTES,
]

// The two tabbed welcome landing pages (Workspaces + Trusted accounts) share a
// soft brand-green glow behind their content.
const WELCOME_LIST_ROUTES = [AppRoutes.welcome.accounts, AppRoutes.welcome.spaces]

const allowPage: ActivationGuard = async () => ({ success: true })

/** Design prototype, off in production builds: its Workspace is mocked, so those pages skip the sign-in redirect. */
const usePageGuard: UseGuard = () => {
  const guard = useFlowActivationGuard()
  return useIsMockWorkspacePage() ? { activationGuard: allowPage } : guard
}

const PageLayout = ({ pathname, children }: { pathname: string; children: ReactElement }): ReactElement => {
  const [isProductionSidebarRoute, isAnimated] = useIsSidebarRoute(pathname)
  // Design prototype, off in production builds: one app bar across the top, with the sidebar under it.
  const isUnifiedShell = useIsUnifiedShell()
  const isSidebarRoute = isUnifiedShell || isProductionSidebarRoute
  const isMockWorkspacePage = useIsMockWorkspacePage()
  const [isSidebarOpen, setSidebarOpen] = useState<boolean>(true)
  const [isSidebarExpanded, setSidebarExpanded] = useState<boolean>(true)
  const [isBatchOpen, setBatchOpen] = useState<boolean>(false)
  const { txFlow, setFullWidth } = useContext(TxModalContext)
  const isStaticPage = STATIC_PAGE_ROUTES.includes(pathname)
  const hideHeader = NO_HEADER_ROUTES.includes(pathname)
  const isWelcomeListRoute = WELCOME_LIST_ROUTES.includes(pathname)
  const parentSafe = useParentSafe()
  // The shell's app bar folds the sidebar to its icon rail instead of hiding it.
  const isBelowMd = useIsBelowMd()
  const isRailToggle = isUnifiedShell && !isBelowMd
  const menuToggleHandler = isRailToggle ? setSidebarExpanded : isSidebarRoute ? setSidebarOpen : undefined

  useRouterGuard({ useGuard: usePageGuard })
  useKeyboardObserver()
  const isTopbarElevated = useIsTopbarElevated()
  const isTopbarAboveOverlay = useIsTopbarAboveOverlay()
  // The Topbar is absolutely positioned, so the content reserves space for it via the
  // `--topbar-height` CSS var. That height is not constant: below the header's `@1100px`
  // container query the safe selector wraps onto its own row, doubling the topbar height.
  // A fixed reserve then lets the topbar overlap the page (WA: dashboard cards clipped).
  const setTopbarNode = useCssHeightVar('--topbar-height')
  const setBreadcrumbsNode = useCssHeightVar('--breadcrumbs-height')

  // Hide sidebar when transaction flow is open
  const isSidebarVisible = isSidebarOpen && !txFlow

  useEffect(() => {
    setFullWidth(!isSidebarVisible)
  }, [isSidebarVisible, setFullWidth])

  return (
    <>
      {isStaticPage && (
        <div className="px-6 py-4">
          <SafeLogo />
        </div>
      )}

      {isSidebarRoute ? (
        <SideDrawer
          isOpen={isSidebarVisible}
          onToggle={setSidebarOpen}
          onSidebarOpenChange={setSidebarExpanded}
          isSidebarExpanded={isSidebarExpanded}
          isExpandedControlled={isRailToggle}
        />
      ) : null}

      <div
        className={classnames(css.main, {
          [css.mainNoSidebar]: !isSidebarVisible || !isSidebarRoute,
          [css.mainAnimated]: isSidebarRoute && isAnimated,
          [css.mainNoHeader]: hideHeader,
          [css.mainSpace]: !hideHeader,
          [css.mainSidebarCollapsed]: isSidebarRoute && isSidebarVisible && !isSidebarExpanded,
        })}
      >
        {!hideHeader && (
          <div
            ref={setTopbarNode}
            className={classnames(css.topbar, {
              [css.topbarShell]: isUnifiedShell,
              [css.topbarElevated]: isTopbarElevated && !isUnifiedShell,
              [css.topbarAboveOverlay]: isTopbarAboveOverlay && !isUnifiedShell,
              // The topbar is absolutely positioned, so it can't inherit `.main`'s sidebar
              // offset — it has to reproduce it. Keep these conditions identical to the
              // `mainNoSidebar` / `mainSidebarCollapsed` ones below or the header drifts out
              // of alignment with the page content underneath it.
              [css.topbarNoSidebar]: !isSidebarVisible || !isSidebarRoute,
              [css.topbarCollapsed]: isSidebarRoute && isSidebarVisible && !isSidebarExpanded,
            })}
          >
            <Topbar
              onMenuToggle={menuToggleHandler}
              onBatchToggle={setBatchOpen}
              isSidebarOpen={isRailToggle ? isSidebarExpanded : isSidebarVisible}
            />
          </div>
        )}

        <div className={classnames(css.content, { [css.welcomeGlow]: isWelcomeListRoute })}>
          <SafeLoadingError>
            {!hideHeader && parentSafe && (
              <div ref={setBreadcrumbsNode}>
                <Breadcrumbs />
              </div>
            )}
            {isUnifiedShell && <UnifiedSafeHeader />}

            {isMockWorkspacePage ? <UnifiedShellStandIn>{children}</UnifiedShellStandIn> : children}
          </SafeLoadingError>
        </div>

        <BatchSidebar isOpen={isBatchOpen} onToggle={setBatchOpen} />

        <Footer />
      </div>

      <SelectSafeModal />
      {/* The prototype's Workspace is mocked, so nothing asks to sign in to it or tours it. */}
      {!isUnifiedShell && <SafeWorkspaceSignInDialog />}
      {!isUnifiedShell && <SafeWorkspaceChooserDialog />}
      {!isUnifiedShell && <WorkspaceTour />}
    </>
  )
}

export default PageLayout
