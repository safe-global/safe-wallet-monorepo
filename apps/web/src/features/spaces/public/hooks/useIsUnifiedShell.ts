import { useRouter } from 'next/compat/router'
import { AppRoutes } from '@/config/routes'
import { useSafeQueryParam } from '@/hooks/useSafeAddressFromUrl'
import { isInWorkspace } from '../../components/Sidebar/unified/fixtures'
import { isSafeInPage, PREVIEW_ROUTE, useIsShellOn, useScenario } from '../../components/Sidebar/unified/scenario'

const NO_SHELL_PREFIXES = [AppRoutes.welcome.index, '/new-safe', '/share']

/** Pages the Safe filter shell wraps: every Safe page, the Workspace pages, the account list and the stand-ins. */
export const isShellRoute = (pathname: string, hasSafe: boolean): boolean => {
  if (pathname === PREVIEW_ROUTE || pathname === AppRoutes.welcome.accounts) return true
  if (NO_SHELL_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) return false
  return hasSafe || pathname === AppRoutes.spaces.index || pathname.startsWith(`${AppRoutes.spaces.index}/`)
}

/** The prototype shows the Safe filter shell on this page. Always false in production builds. */
export const useIsUnifiedShell = (): boolean => {
  const isOn = useIsShellOn()
  // The compat router is null where no router is mounted, as in a unit test.
  const pathname = useRouter()?.pathname ?? ''
  const safe = useSafeQueryParam()
  return isOn && isShellRoute(pathname, !!safe)
}

/** A Workspace page inside the shell. The prototype's Workspace is mocked, so nothing on it needs sign-in. */
export const useIsMockWorkspacePage = (): boolean => {
  const pathname = useRouter()?.pathname ?? ''
  return useIsUnifiedShell() && pathname.startsWith(AppRoutes.spaces.index)
}

/** Safe pages in the page (tabs or one page), outside a Workspace: the shell has no sidebar at all. Always false in production builds. */
export const useIsUnifiedShellWithoutSidebar = (): boolean => {
  const isShell = useIsUnifiedShell()
  const [scenario] = useScenario()
  return isShell && isSafeInPage(scenario) && !isInWorkspace(scenario)
}
