import type { ComponentType } from 'react'
import {
  ArrowRightLeft,
  BookUser,
  Coins,
  Database,
  FileText,
  History,
  Landmark,
  LayoutGrid,
  ListChecks,
  Orbit,
  Repeat2,
  Settings,
  Shield,
  TrendingUp,
  UsersRound,
  House,
  LayoutDashboard,
  Settings2,
} from 'lucide-react'
import { AppRoutes } from '@/config/routes'
import { MOCK_SPACE_ID } from './fixtures'
import { PREVIEW_ROUTE } from './scenario'

export type ShellPageKey =
  | 'overview'
  | 'assets'
  | 'transactions'
  | 'earn'
  | 'addressBook'
  | 'apps'
  | 'settings'
  | 'swap'
  | 'bridge'
  | 'stake'
  | 'policies'
  | 'reports'
  | 'security'
  | 'activity'
  | 'members'
  | 'plan'
  | 'workspaceSettings'
  | 'safeAccounts'

/** The paid plans a Workspace page can need. A page without one is on every plan, Free included. */
export type PaidPlan = 'starter' | 'business'

export const PLAN_RANK: Record<PaidPlan, number> = { starter: 1, business: 2 }
export const PLAN_NAMES: Record<PaidPlan, string> = { starter: 'Starter', business: 'Business' }

/** How a page reacts to the picked Safe. `workspace` narrows a Workspace page to it, `workspaceOnly` never does. */
export type ShellPageScope = 'follows' | 'ignores' | 'oneSafe' | 'workspace' | 'workspaceOnly'

export type ShellPage = {
  key: ShellPageKey
  label: string
  icon: ComponentType<{ className?: string }>
  scope: ShellPageScope
  safeRoute?: string
  workspaceRoute?: string
  /** No page in code yet. A guess for developers to confirm, never linked to. */
  proposedRoute?: string
  /** The name in the workspace's main list, where the page covers every Safe. */
  workspaceLabel?: string
  /** The name in a Safe's own tabs, when the Safe sits in the page rather than the sidebar. */
  inPageLabel?: string
  /** The icon in the workspace's main list, where the page goes by its workspace name. */
  workspaceIcon?: ComponentType<{ className?: string }>
  /** The lowest plan the Workspace page is on. Without one it's on Free, which groups Safes and invites a team. */
  plan?: PaidPlan
  /** Below its plan the page still opens, built only from what Free already loads: each Safe's value, signers and
   * pending count. */
  hasFreeView?: boolean
  /** Locked-item copy: what it does, an example with the user's own Safe, and the read-only preview rows. */
  what?: string
  example?: (safeName: string) => string
  preview?: string[]
}

export const SHELL_PAGES: Record<ShellPageKey, ShellPage> = {
  overview: {
    key: 'overview',
    label: 'Overview',
    workspaceLabel: 'Home',
    icon: LayoutDashboard,
    workspaceIcon: House,
    scope: 'follows',
    safeRoute: AppRoutes.home,
    workspaceRoute: AppRoutes.spaces.index,
  },
  assets: {
    key: 'assets',
    label: 'Assets',
    icon: Coins,
    scope: 'follows',
    safeRoute: AppRoutes.balances.index,
    proposedRoute: '/spaces/assets',
    plan: 'starter',
    hasFreeView: true,
    what: 'Every token across your Safes, in one table.',
    example: (safe) => `See what ${safe} holds next to your other Safes, with a network column.`,
    preview: ['Tokens, positions and NFTs', 'A Safe and a network column', 'One total across your Safes'],
  },
  transactions: {
    key: 'transactions',
    label: 'Transactions',
    icon: ArrowRightLeft,
    scope: 'follows',
    safeRoute: AppRoutes.transactions.history,
    workspaceRoute: AppRoutes.spaces.transactions,
    plan: 'starter',
    hasFreeView: true,
    what: 'One queue for every Safe. Sign without switching.',
    example: (safe) => `See what is waiting on ${safe} and your other Safes without opening each one.`,
    preview: ['Pending across every Safe and network', 'Filter by Safe, network and signer', 'Sign from the list'],
  },
  earn: {
    key: 'earn',
    label: 'Earn',
    workspaceLabel: 'Treasury',
    inPageLabel: 'Treasury',
    icon: TrendingUp,
    scope: 'follows',
    safeRoute: AppRoutes.earn,
    proposedRoute: '/spaces/treasury',
    plan: 'starter',
    hasFreeView: true,
    what: 'Put idle cash to work across all your Safes.',
    example: (safe) => `See how much of ${safe} is idle and deposit it from the same page.`,
    preview: ['Idle and deposited, across your Safes', 'Your deposits and where they are', 'Deposit from any Safe'],
  },
  addressBook: {
    key: 'addressBook',
    label: 'Address book',
    icon: BookUser,
    scope: 'ignores',
    safeRoute: AppRoutes.addressBook,
    workspaceRoute: AppRoutes.spaces.addressBook,
    plan: 'starter',
    what: 'One address book your whole team shares.',
    example: (safe) => `Name the addresses ${safe} pays once, and everyone on the team sees them.`,
    preview: ['Shared names for every Safe', 'Labels your team sees', 'Import and export'],
  },
  apps: { key: 'apps', label: 'Apps', icon: LayoutGrid, scope: 'oneSafe', safeRoute: AppRoutes.apps.index },
  settings: {
    key: 'settings',
    label: 'Settings',
    icon: Settings,
    scope: 'oneSafe',
    safeRoute: AppRoutes.settings.setup,
  },
  swap: { key: 'swap', label: 'Swap', icon: Repeat2, scope: 'oneSafe', safeRoute: AppRoutes.swap },
  bridge: { key: 'bridge', label: 'Bridge', icon: Orbit, scope: 'oneSafe', safeRoute: AppRoutes.bridge },
  stake: { key: 'stake', label: 'Stake', icon: Database, scope: 'oneSafe', safeRoute: AppRoutes.stake },
  policies: {
    key: 'policies',
    label: 'Policies',
    icon: Landmark,
    scope: 'workspace',
    workspaceRoute: AppRoutes.spaces.policies,
    plan: 'business',
    what: 'Set the rules every transaction has to follow.',
    example: (safe) => `Let ${safe} send up to 10,000 USDC a day to known addresses, and flag the rest.`,
    preview: ['Spending limits per token and period', 'Allowlists for recipients', 'Who can propose transactions'],
  },
  reports: {
    key: 'reports',
    label: 'Reports',
    icon: FileText,
    scope: 'workspace',
    proposedRoute: '/spaces/reports',
    plan: 'business',
    what: 'Statements for any period, ready for your accountant.',
    example: (safe) => `Export what ${safe} received and sent last quarter as one statement.`,
    preview: ['Statements by period', 'One Safe or all of them', 'Export for your accountant'],
  },
  security: {
    key: 'security',
    label: 'Security hub',
    icon: Shield,
    scope: 'workspace',
    workspaceRoute: AppRoutes.spaces.security,
    plan: 'business',
    what: 'Catch risky setups across all your Safes.',
    example: (safe) => `Get told when ${safe} has an outdated module or a risky signer setup.`,
    preview: ['Setup checks per Safe', 'A report for each Safe', 'Workspace sign-in checks'],
  },
  activity: {
    key: 'activity',
    label: 'Activity log',
    icon: History,
    scope: 'workspace',
    workspaceRoute: AppRoutes.spaces.activity,
    plan: 'starter',
    what: 'See who did what in your Workspace, and when.',
    example: (safe) => `See who changed the ${safe} signers last week.`,
    preview: ['Member and Safe changes', 'Filter by person and date', 'Export for audits'],
  },
  members: {
    key: 'members',
    label: 'Members',
    icon: UsersRound,
    scope: 'workspaceOnly',
    workspaceRoute: AppRoutes.spaces.members,
    what: 'Invite your team, with admin and member roles.',
    example: (safe) => `Give your finance lead a view of ${safe} without making them a signer.`,
    preview: ['Admin and member roles', 'Invite by email or wallet', 'Unlimited members'],
  },
  plan: {
    key: 'plan',
    label: 'Plan',
    icon: ListChecks,
    scope: 'workspaceOnly',
    workspaceRoute: AppRoutes.spaces.plans,
    what: 'Your plan, your trial and billing.',
    example: () => 'Start a 30-day trial. No card needed, and nothing changes for your Safes.',
    preview: ['Free, Starter, Business and Enterprise', 'Compare features', 'Billing for admins'],
  },
  workspaceSettings: {
    key: 'workspaceSettings',
    label: 'Workspace settings',
    icon: Settings,
    scope: 'workspaceOnly',
    workspaceRoute: AppRoutes.spaces.settings,
  },
  safeAccounts: {
    key: 'safeAccounts',
    label: 'Manage Safes',
    icon: Settings2,
    scope: 'workspaceOnly',
    workspaceRoute: AppRoutes.spaces.safeAccounts,
  },
}

export const isWorkspacePage = ({ scope }: ShellPage): boolean => scope === 'workspace' || scope === 'workspaceOnly'

/** Today's Free order and labels, for a Safe's own sidebar. */
/** The Safe's own list. Its Overview is the Safe itself, at the top of the sidebar. */
export const FREE_MAIN: ShellPageKey[] = ['assets', 'transactions', 'addressBook', 'apps', 'settings']
export const FREE_DEFI: ShellPageKey[] = ['swap', 'bridge', 'earn', 'stake']

/** Grouped by job: operate in the main list, watch under Monitor, and run the workspace from its menu. */
/** The Workspace row above this list opens its overview, as a Safe row opens the Safe's. */
export const PRO_MAIN: ShellPageKey[] = ['assets', 'transactions', 'earn']
export const MONITOR: ShellPageKey[] = ['policies', 'security', 'reports', 'activity']
export const SWITCHER_PAGES: ShellPageKey[] = ['members', 'addressBook', 'plan', 'safeAccounts', 'workspaceSettings']

const PATH_PREFIXES: [string, ShellPageKey][] = [
  [AppRoutes.spaces.transactions, 'transactions'],
  [AppRoutes.spaces.addressBook, 'addressBook'],
  [AppRoutes.spaces.policies, 'policies'],
  [AppRoutes.spaces.security, 'security'],
  [AppRoutes.spaces.activity, 'activity'],
  [AppRoutes.spaces.members, 'members'],
  [AppRoutes.spaces.plans, 'plan'],
  [AppRoutes.spaces.settings, 'workspaceSettings'],
  [AppRoutes.spaces.safeAccounts, 'safeAccounts'],
  [AppRoutes.home, 'overview'],
  [AppRoutes.balances.index, 'assets'],
  [AppRoutes.transactions.index, 'transactions'],
  [AppRoutes.earn, 'earn'],
  [AppRoutes.addressBook, 'addressBook'],
  [AppRoutes.apps.index, 'apps'],
  [AppRoutes.settings.index, 'settings'],
  [AppRoutes.swap, 'swap'],
  [AppRoutes.bridge, 'bridge'],
  [AppRoutes.stake, 'stake'],
]

export const isShellPageKey = (value: unknown): value is ShellPageKey =>
  typeof value === 'string' && Object.hasOwn(SHELL_PAGES, value)

/** The page a URL shows, or undefined for a URL the shell has no item for (a transaction link still opens). */
export const getShellPageKey = (pathname: string, feature?: unknown): ShellPageKey | undefined => {
  if (pathname === PREVIEW_ROUTE) return isShellPageKey(feature) ? feature : undefined
  if (pathname === AppRoutes.spaces.index || pathname === AppRoutes.welcome.accounts) return 'overview'
  return PATH_PREFIXES.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))?.[1]
}

export type ShellHref = { pathname: string; query: Record<string, string> }

export type ShellContext = {
  /** The Workspace is open, not My accounts. */
  isWorkspace: boolean
  /** The open workspace's plan includes the Workspace pages. */
  hasPro: boolean
  /** How far up the plans the open workspace is: 0 Free, 1 Starter, 2 Business, 3 Enterprise. Defaults from `hasPro`. */
  planRank?: number
  /** The picked Safe as `<chain>:<address>`, or undefined for All Safes. */
  safe: string | undefined
}

export type ShellLink =
  /** An existing page, at its existing URL. */
  | { kind: 'page'; href: ShellHref }
  /** No route in code yet: a stand-in that names the proposed one. */
  | { kind: 'placeholder'; href: ShellHref }
  /** Not on the plan: a read-only preview with the trial offer. */
  | { kind: 'preview'; href: ShellHref }
  /** Needs exactly one Safe and none is picked. */
  | { kind: 'pickSafe' }

/** The page is on the open workspace's plan. */
export const isOnPlan = (page: ShellPage, { hasPro, planRank }: ShellContext): boolean =>
  !page.plan || (planRank ?? (hasPro ? 3 : 0)) >= PLAN_RANK[page.plan]

/** Below its plan, a Workspace page that opens its Free version instead of the preview. */
export const isFreeView = (page: ShellPage, context: ShellContext): boolean =>
  context.isWorkspace && !!page.hasFreeView && !isOnPlan(page, context)

const opensOnPlan = (page: ShellPage, context: ShellContext): boolean =>
  isOnPlan(page, context) || isFreeView(page, context)

const standIn = (key: ShellPageKey, { isWorkspace, safe }: ShellContext): ShellHref => ({
  pathname: PREVIEW_ROUTE,
  query: { feature: key, ...(safe ? { safe } : {}), ...(isWorkspace ? { spaceId: MOCK_SPACE_ID } : {}) },
})

const getWorkspacePageLink = (page: ShellPage, context: ShellContext): ShellLink => {
  if (!context.isWorkspace || !opensOnPlan(page, context)) return { kind: 'preview', href: standIn(page.key, context) }
  if (!page.workspaceRoute) return { kind: 'placeholder', href: standIn(page.key, context) }
  // `&safe=` on a Workspace URL is prototype-only until developers confirm it.
  const safe = page.scope === 'workspace' ? context.safe : undefined
  return {
    kind: 'page',
    href: { pathname: page.workspaceRoute, query: { spaceId: MOCK_SPACE_ID, ...(safe ? { safe } : {}) } },
  }
}

const getAllSafesLink = (page: ShellPage, context: ShellContext): ShellLink => {
  if (page.scope === 'oneSafe') return { kind: 'pickSafe' }
  if (!context.isWorkspace) {
    if (page.key === 'overview') return { kind: 'page', href: { pathname: AppRoutes.welcome.accounts, query: {} } }
    return page.scope === 'follows' ? { kind: 'preview', href: standIn(page.key, context) } : { kind: 'pickSafe' }
  }
  if (!opensOnPlan(page, context)) return { kind: 'preview', href: standIn(page.key, context) }
  if (!page.workspaceRoute) return { kind: 'placeholder', href: standIn(page.key, context) }
  return { kind: 'page', href: { pathname: page.workspaceRoute, query: { spaceId: MOCK_SPACE_ID } } }
}

/** Where a nav item goes for the open workspace and the picked Safe. Safe pages keep their existing URL. */
export const getShellLink = (key: ShellPageKey, context: ShellContext): ShellLink => {
  const page = SHELL_PAGES[key]
  // Inside a Workspace, a Safe's Transactions is the Workspace's page filtered to that Safe, on every plan.
  if (key === 'transactions' && context.isWorkspace && context.safe) {
    return {
      kind: 'page',
      href: { pathname: AppRoutes.spaces.transactions, query: { spaceId: MOCK_SPACE_ID, safe: context.safe } },
    }
  }
  if (isWorkspacePage(page)) return getWorkspacePageLink(page, context)
  if (!context.safe || !page.safeRoute) return getAllSafesLink(page, context)
  return {
    kind: 'page',
    href: {
      pathname: page.safeRoute,
      query: { safe: context.safe, ...(context.isWorkspace ? { spaceId: MOCK_SPACE_ID } : {}) },
    },
  }
}

const keepsPage = (page: ShellPage, context: ShellContext): boolean => {
  if (page.scope === 'workspaceOnly') return false
  if (context.safe) return page.scope !== 'workspace' || (context.isWorkspace && isOnPlan(page, context))
  return context.isWorkspace && page.scope !== 'oneSafe' && isOnPlan(page, context)
}

/** Where picking a Safe, or All Safes, goes: the current page where it exists for the pick, Overview otherwise. */
export const getPickSafeHref = (current: ShellPageKey | undefined, context: ShellContext): ShellHref => {
  const key = current && keepsPage(SHELL_PAGES[current], context) ? current : 'overview'
  const link = getShellLink(key, context)
  if (link.kind !== 'pickSafe') return link.href
  return { pathname: AppRoutes.welcome.accounts, query: {} }
}

/** The production URL a stand-in stands for, for the note developers read on the page. */
export const getIntendedUrl = (key: ShellPageKey, { safe }: Pick<ShellContext, 'safe'>): string | undefined => {
  const page = SHELL_PAGES[key]
  const route = page.workspaceRoute ?? page.proposedRoute
  if (!route) return undefined
  const filter = safe && page.scope !== 'workspaceOnly' ? `&safe=${safe}` : ''
  return `${route}?spaceId=…${filter}`
}
