import { useEffect, useMemo, useState, type MouseEvent, type ReactElement, type ReactNode } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import type { NextRouter } from 'next/router'
import { useRouter } from 'next/router'
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime'
import { http, HttpResponse } from 'msw'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { createChainData, createChainsPageDataV2 } from '@/stories/mocks/chains'
import { createMockRouter } from '@/stories/routerDecorator'
import { AppRoutes } from '@/config/routes'
import { getMockSafes, getPersonalSafes, hasWorkspace, MOCK_SPACE_ID } from './fixtures'
import { ProPreview } from './ProPreview'
import { PAGE_MAIN_CLASS, SafeOverview, WorkspaceHome } from './HomePages'
import { WorkspaceTransactions } from './WorkspaceTransactions'
import { AssetsPage } from './AssetsPage'
import { SafeOnePage } from './SafeOnePage'
import { TreasuryPage } from './TreasuryPage'
import { useShell } from './useShell'
import {
  DEFAULT_SCENARIO,
  isSafeInPage,
  PLAN_OPTIONS,
  PREVIEW_ROUTE,
  SCENARIO_KEY,
  SWITCH_KEY,
  turnPrototypeOff,
  type Scenario,
} from './scenario'
import { getShellPageKey, isFreeView, isOnPlan, SHELL_PAGES } from './shellPages'

type Location = { pathname: string; query: Record<string, string> }

const toLocation = (url: Parameters<NextRouter['push']>[0]): Location => {
  if (typeof url !== 'string') {
    const query = typeof url.query === 'object' && url.query ? url.query : {}
    return {
      pathname: url.pathname ?? '/',
      query: Object.fromEntries(Object.entries(query).map(([key, value]) => [key, String(value)])),
    }
  }
  const parsed = new URL(url, 'http://localhost')
  return { pathname: parsed.pathname, query: Object.fromEntries(parsed.searchParams) }
}

const toUrl = ({ pathname, query }: Location): string => {
  const search = Object.entries(query)
    .map(([key, value]) => `${key}=${value}`)
    .join('&')
  return search ? `${pathname}?${search}` : pathname
}

/** A router that holds the address in state, so links and the Safe pickers move between pages inside a story. */
const StoryRouter = ({ start, children }: { start: Location; children: ReactNode }): ReactElement => {
  const [location, setLocation] = useState(start)
  const router = useMemo(() => {
    const go: NextRouter['push'] = async (url) => {
      setLocation(toLocation(url))
      return true
    }
    return createMockRouter({ ...location, route: location.pathname, asPath: toUrl(location), push: go, replace: go })
  }, [location])
  // Storybook hands next/link its own router, so link clicks are picked up here as they bubble.
  const followLink = (event: MouseEvent) => {
    const href = (event.target as HTMLElement).closest('a[href]')?.getAttribute('href')
    if (!href?.startsWith('/')) return
    event.preventDefault()
    void router.push(href)
  }
  return (
    <RouterContext.Provider value={router}>
      <div className="contents" onClick={followLink}>
        {children}
      </div>
    </RouterContext.Provider>
  )
}

/** Stands in for the page. The prototype is the shell only, so the canvas names the page and its address. */
const Canvas = (): ReactElement => {
  const { pathname, query, asPath } = useRouter()
  const key = getShellPageKey(pathname, query.feature)
  const shell = useShell()

  if (pathname === AppRoutes.spaces.transactions) return <WorkspaceTransactions shell={shell} />
  // Assets and Treasury open for one Safe, or across the Workspace: in full on a plan that has them, else their Free version.
  const isMoneyPage = key === 'assets' || key === 'earn'
  if (
    isMoneyPage &&
    (pathname !== PREVIEW_ROUTE ||
      (shell.isWorkspace && (isOnPlan(SHELL_PAGES[key], shell.context) || isFreeView(SHELL_PAGES[key], shell.context))))
  ) {
    return key === 'assets' ? <AssetsPage shell={shell} /> : <TreasuryPage shell={shell} />
  }
  if (pathname === PREVIEW_ROUTE || pathname.startsWith(AppRoutes.spaces.index)) return <ProPreview />
  if (key === 'overview' && shell.safe && shell.scenario.safeNav === 'onePage') return <SafeOnePage shell={shell} />
  if (key === 'overview') return shell.safe ? <SafeOverview shell={shell} /> : <WorkspaceHome shell={shell} />

  return (
    <main className={PAGE_MAIN_CLASS} data-testid="story-canvas">
      <h1 className="text-2xl font-bold">
        {key === 'addressBook' && shell.safe && isSafeInPage(shell.scenario)
          ? 'Contacts'
          : key
            ? SHELL_PAGES[key].label
            : 'Page'}
      </h1>
      <p className="text-muted-foreground">
        Today&apos;s page renders here, unchanged. This prototype is the app bar and the sidebar only.
      </p>
      <code className="break-all text-sm">{asPath}</code>
    </main>
  )
}

/** The shell stays on only while these stories are open, so other stories in the same Storybook render as today. */
const ShellOnWhileOpen = ({ children }: { children: ReactNode }): ReactElement => {
  useEffect(() => () => turnPrototypeOff(), [])
  return <>{children}</>
}

type Args = Pick<
  Scenario,
  'layout' | 'context' | 'plan' | 'safes' | 'role' | 'tier' | 'surface' | 'safeNav' | 'hypernative' | 'pinnedSafes'
> & {
  /** Where the story opens: every Safe of the workspace, its first Safe, or a Safe nobody has named. */
  start: 'allSafes' | 'safe' | 'unnamedSafe'
  /** Open on Assets or Treasury instead of the overview. */
  startPage?: 'assets' | 'earn'
}

// The mock Safe nobody named, third in the Safes list.
const UNNAMED_SAFE = 'sep:0x03042B890b99552b60A073F808100517fb148F60'

const getStart = ({ context, plan, safes, start, startPage }: Args): Location => {
  const isWorkspace = context === 'workspace' && hasWorkspace(plan)
  if (start === 'allSafes' && startPage && isWorkspace) {
    return { pathname: PREVIEW_ROUTE, query: { feature: startPage, spaceId: MOCK_SPACE_ID } }
  }
  if (start === 'allSafes') {
    return isWorkspace
      ? { pathname: AppRoutes.spaces.index, query: { spaceId: MOCK_SPACE_ID } }
      : { pathname: AppRoutes.welcome.accounts, query: {} }
  }
  const safe =
    start === 'unnamedSafe' ? UNNAMED_SAFE : (isWorkspace ? getMockSafes(safes) : getPersonalSafes(safes))[0].safe
  const pathname =
    startPage === 'assets' ? AppRoutes.balances.index : startPage === 'earn' ? AppRoutes.earn : AppRoutes.home
  return { pathname, query: { safe, ...(isWorkspace ? { spaceId: MOCK_SPACE_ID } : {}) } }
}

const chains = createChainsPageDataV2(createChainData())
const chainsWithEarn = {
  ...chains,
  results: chains.results.map((chain) => ({ ...chain, features: [...new Set([...chain.features, FEATURES.EARN])] })),
}

const setup = createMockStory({ scenario: 'efSafe', wallet: 'owner', layout: 'fullPage', pathname: AppRoutes.home })

// Earn is off in the mock networks. It is on here, as it is for a Safe that has Earn in its sidebar today.
// First in the list, because the first matching handler wins.
const handlers = [http.get(/\/v2\/chains$/, () => HttpResponse.json(chainsWithEarn)), ...setup.handlers]

const meta = {
  title: 'Prototypes/One Safe{Wallet}',
  component: Canvas,
  args: {
    layout: DEFAULT_SCENARIO.layout,
    context: DEFAULT_SCENARIO.context,
    plan: DEFAULT_SCENARIO.plan,
    safes: DEFAULT_SCENARIO.safes,
    role: DEFAULT_SCENARIO.role,
    tier: DEFAULT_SCENARIO.tier,
    surface: DEFAULT_SCENARIO.surface,
    safeNav: DEFAULT_SCENARIO.safeNav,
    hypernative: DEFAULT_SCENARIO.hypernative,
    pinnedSafes: DEFAULT_SCENARIO.pinnedSafes,
    start: 'allSafes',
  },
  argTypes: {
    layout: {
      control: { type: 'inline-radio', labels: { today: 'Today', filter: 'Updated' } },
      options: ['today', 'filter'],
    },
    context: {
      control: { type: 'inline-radio', labels: { accounts: 'My accounts', workspace: 'Workspace' } },
      options: ['accounts', 'workspace'],
    },
    plan: {
      control: { type: 'select', labels: Object.fromEntries(PLAN_OPTIONS.map((o) => [o.value, o.label])) },
      options: PLAN_OPTIONS.map((o) => o.value),
    },
    safes: { control: 'inline-radio', options: [1, 3, 12] },
    role: { control: 'inline-radio', options: ['admin', 'member'] },
    tier: { control: 'inline-radio', options: ['free', 'pro', 'business', 'enterprise'] },
    safeNav: {
      control: { type: 'inline-radio', labels: { sidebar: 'Own sidebar', tabs: 'Tabs', onePage: 'One page' } },
      options: ['sidebar', 'tabs', 'onePage'],
    },
    start: {
      control: {
        type: 'inline-radio',
        labels: { allSafes: 'All Safes', safe: 'First Safe', unnamedSafe: 'Unnamed Safe' },
      },
      options: ['allSafes', 'safe', 'unnamedSafe'],
    },
  },
  parameters: { layout: 'fullscreen', ...setup.parameters, msw: { handlers } },
  // The state bar, the app bar and the menus move with the pointer and the clock.
  tags: ['skip-visual-test'],
  decorators: [
    setup.decorator,
    (Story, { args }) => {
      const { start: _start, startPage: _startPage, ...scenarioArgs } = args as Args
      const scenario: Scenario = { ...DEFAULT_SCENARIO, ...scenarioArgs }
      try {
        window.localStorage.setItem(SWITCH_KEY, 'on')
        window.localStorage.setItem(SCENARIO_KEY, JSON.stringify(scenario))
      } catch {
        // Storage blocked: the page falls back to today's layout.
      }
      return (
        <ShellOnWhileOpen>
          <StoryRouter key={JSON.stringify(args)} start={getStart(args as Args)}>
            <Story />
          </StoryRouter>
        </ShellOnWhileOpen>
      )
    },
  ],
} satisfies Meta<Args>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Start here for a walkthrough: the Business Workspace on an 8-day trial, on its Home.
 * Open a Safe from the sidebar for its Overview; the state bar switches Today and Updated, tiers and trial days.
 */
export const Demo: Story = {}

/** Same as Demo, kept so earlier links still open: grey chrome around a white page. */
export const DemoWhitePage: Story = { args: { surface: 'whitePage' } }

/** The earlier surface: white chrome around a grey page. */
export const DemoGreyPage: Story = { args: { surface: 'greyPage' } }

/** One example Workspace per tier, on All Safes and on a Safe. The badge beside the logo names the open tier. */
export const FreeWorkspace: Story = { args: { tier: 'free' } }

/** A Safe opened in the Workspace: a Back row, the Safe, then the Safe's own list. The address is in the bar. */
export const FreeSafeView: Story = { args: { tier: 'free', start: 'safe', safeNav: 'sidebar' } }

export const ProWorkspace: Story = { args: { tier: 'pro' } }

export const ProSafeView: Story = { args: { tier: 'pro', start: 'safe' } }

/**
 * "In page" layout: inside a Safe the sidebar stays on the Workspace, with the Safe marked in its list, and the
 * Safe's pages are tabs under its name in the page.
 */
/** The earlier layout: an opened Safe takes over the sidebar, with a back button where the logo was. */
export const OwnSidebarSafe: Story = { args: { start: 'safe', safeNav: 'sidebar' } }

export const SafeInPage: Story = { args: { start: 'safe', safeNav: 'tabs' } }

/** "In page" layout with no Workspace: no sidebar at all. The Safe page holds everything, as a lightweight Safe. */
export const NoWorkspaceInPage: Story = {
  args: { plan: 'free', context: 'accounts', safes: 3, start: 'safe', safeNav: 'tabs' },
}

/**
 * "One page" layout: no tabs. The Safe header carries Send, Receive, Swap, More and settings, and the page stacks
 * what needs you, assets, setup, activity and apps, each with a link to its full view.
 */
export const OnePageSafe: Story = { args: { start: 'safe', safeNav: 'onePage' } }

/** Assets across the Workspace: every token and deposit, by asset or by Safe. */
export const WorkspaceAssets: Story = { args: { startPage: 'assets' } }

/** Treasury across the Workspace: what earns, what's idle and where it could go. */
export const WorkspaceTreasury: Story = { args: { startPage: 'earn' } }

/** Assets for one Safe, under the One page header. */
export const OnePageAssets: Story = { args: { start: 'safe', safeNav: 'onePage', startPage: 'assets' } }

/** Treasury for one Safe, under the One page header. */
export const OnePageTreasury: Story = { args: { start: 'safe', safeNav: 'onePage', startPage: 'earn' } }

/** "One page" for a Safe with no name: its short address stands in, as production shows it. */
export const OnePageUnnamedSafe: Story = { args: { start: 'unnamedSafe', safeNav: 'onePage' } }

/** "One page" with no Workspace: no sidebar, just the Safe's page. */
export const NoWorkspaceOnePage: Story = {
  args: { plan: 'free', context: 'accounts', safes: 3, start: 'safe', safeNav: 'onePage' },
}

/** Where the demo starts. */
export const BusinessWorkspace: Story = { args: { tier: 'business' } }

export const BusinessSafeView: Story = { args: { tier: 'business', start: 'safe' } }

export const EnterpriseWorkspace: Story = { args: { tier: 'enterprise', safes: 12 } }

export const EnterpriseSafeView: Story = { args: { tier: 'enterprise', safes: 12, start: 'safe' } }

/** Pinned Safes sit at the top of Safes, with their pin showing. */
export const PinnedSafes: Story = {
  args: { safes: 12, pinnedSafes: [getMockSafes(12)[9].safe, getMockSafes(12)[4].safe] },
}

/** My accounts beside the Workspaces: always Free. */
export const MyAccounts: Story = { args: { context: 'accounts' } }

export const TwelveSafes: Story = { args: { safes: 12, start: 'safe' } }

/** Members get the same list. Members, Plan and Workspace settings are view only in the switcher menu. */
export const Member: Story = { args: { role: 'member', start: 'safe' } }

/** No workspace, one Safe: today's list in today's order, "New transaction", no All Safes and no Back row. */
export const NoWorkspaceOneSafe: Story = {
  args: { plan: 'free', context: 'accounts', safes: 1, start: 'safe', safeNav: 'sidebar' },
}

/** No workspace, several Safes: Back leads to My accounts, the button reads "New" and the Workspace group is locked. */
export const NoWorkspaceSeveralSafes: Story = {
  args: { plan: 'free', context: 'accounts', start: 'safe', safeNav: 'sidebar' },
}

/** All Safes with no workspace is the account list. Views across Safes are locked previews, the rest ask which Safe. */
export const NoWorkspaceAllSafes: Story = { args: { plan: 'free', context: 'accounts', start: 'allSafes' } }

/** My accounts stays Free whatever the Workspace's tier. */
export const MyAccountsSafeView: Story = { args: { context: 'accounts', start: 'safe' } }

/** The trial as one line at the foot of the sidebar, and its days in the badge beside the logo. */
export const TrialTwentyTwoDays: Story = { args: { plan: 'trial-22', start: 'safe' } }

export const Trial: Story = { args: { plan: 'trial', start: 'safe' } }

/** Members see the same card, with no Upgrade button. */
export const TrialMember: Story = { args: { plan: 'trial-3', role: 'member', start: 'safe' } }

export const TrialThreeDays: Story = { args: { plan: 'trial-3', start: 'safe' } }

export const TrialLastDay: Story = { args: { plan: 'trial-last', start: 'safe' } }

/** The Workspace group goes back to locked. Every Safe page works as before. */
export const TrialEnded: Story = { args: { plan: 'trial-ended', start: 'safe' } }

/** Production, for comparison: the Safe sidebar and today's header. */
export const TodayMyAccounts: Story = { args: { layout: 'today', context: 'accounts', start: 'safe' } }

/** Production, for comparison: a Workspace Safe in today's sidebar and header. */
export const TodayProWorkspace: Story = { args: { layout: 'today', start: 'safe' } }

/** Below 900 the sidebar is a drawer and the bar keeps the Safe's name, a one-tap Safe switch and New. */
export const Mobile: Story = { args: { start: 'safe' }, parameters: { viewport: { defaultViewport: 'mobile' } } }
