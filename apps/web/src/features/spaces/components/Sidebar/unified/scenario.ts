import { useCallback, useSyncExternalStore } from 'react'

export type PlanState = 'free' | 'trial-22' | 'trial' | 'trial-3' | 'trial-last' | 'paid' | 'trial-ended'
export type SafeCount = 1 | 3 | 12
export type Role = 'admin' | 'member'
export type Context = 'accounts' | 'workspace'
/** Today: the production sidebars and header. Filter ("Updated"): the new shell, one app bar and one sidebar. */
export type Layout = 'today' | 'filter'

/** The plan a Workspace is on. Each tier has one example Workspace. */
export type Tier = 'free' | 'pro' | 'business' | 'enterprise'
/** A row of the workspace switcher: My accounts, or the example Workspace of a tier. */
export type WorkspaceId = 'accounts' | Tier
/** Grey page: white chrome around a grey content area. White page: grey chrome around a white content area. */
export type Surface = 'greyPage' | 'whitePage'
/**
 * Where an open Safe's pages go: its own sidebar with a back button, tabs in the page, or one page with actions in its
 * header. The last two keep a Workspace's sidebar, and outside a Workspace drop the sidebar.
 */
export type SafeNav = 'sidebar' | 'tabs' | 'onePage'
/** Hypernative for the open Safe: you're logged in, logged out, or logged in with its Guard on the Safe. */
export type HypernativeState = 'in' | 'out' | 'guard'

/**
 * Who's signed in, as one account: `real` keeps today's wallet chip; the rest are mock. `mismatch` is signed in with one
 * wallet while another is connected.
 */
export type AccountState = 'real' | 'out' | 'wallet' | 'email' | 'emailWallet' | 'mismatch'

export const ACCOUNT_STATES: AccountState[] = ['real', 'out', 'wallet', 'email', 'emailWallet', 'mismatch']

export type Scenario = {
  plan: PlanState
  safes: SafeCount
  role: Role
  /** Which side of the workspace switcher is open. */
  context: Context
  layout: Layout
  /** Which Workspace is open, or was last open when `context` is My accounts. */
  tier: Tier
  surface: Surface
  safeNav: SafeNav
  hypernative: HypernativeState
  account: AccountState
  /** Safes pinned to the top of the Safes section, as `<chain>:<address>`. */
  pinnedSafes: string[]
}

/** Starts in the Business Workspace on an 8-day trial, on the new shell, where an opened Safe is one page. */
export const DEFAULT_SCENARIO: Scenario = {
  plan: 'trial',
  safes: 12,
  role: 'admin',
  context: 'workspace',
  layout: 'filter',
  tier: 'business',
  surface: 'whitePage',
  safeNav: 'onePage',
  hypernative: 'in',
  account: 'real',
  pinnedSafes: [],
}

export const PLAN_OPTIONS: { value: PlanState; label: string }[] = [
  { value: 'free', label: 'No workspace' },
  { value: 'trial-22', label: 'Trial, 22 days' },
  { value: 'trial', label: 'Trial, 8 days' },
  { value: 'trial-3', label: 'Trial, 3 days' },
  { value: 'trial-last', label: 'Trial, last day' },
  { value: 'paid', label: 'Paid' },
  { value: 'trial-ended', label: 'Trial ended' },
]

/** The open Safe's pages live in the page rather than in a sidebar of their own. */
export const isSafeInPage = ({ safeNav }: Pick<Scenario, 'safeNav'>): boolean => safeNav !== 'sidebar'

/** The switch and the scenario live in localStorage, so the mobile frame (same origin) follows the outer bar. */
export const SWITCH_KEY = 'unifiedSidebarPrototype'
export const SCENARIO_KEY = 'unifiedSidebarPrototype.scenario.v7'
const CHANGE_EVENT = 'unified-sidebar-prototype-change'

/** The stand-in page for locked items and pages with no route yet. */
export const PREVIEW_ROUTE = '/prototypes/pro-preview'

/** `?proto=sidebar` turns the prototype on, `?proto=off` turns it off. */
export const SWITCH_QUERY = 'proto'

const read = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

const write = (key: string, value: string | null) => {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {
    // Private windows can block storage: the prototype then lasts only for this page view.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

const isEnabledBuild = (): boolean => process.env.NEXT_PUBLIC_IS_PRODUCTION !== 'true'

/** Reads `?proto=` once per page load and stores it, so the switch survives navigation without the query. */
export const syncSwitchFromUrl = (search: string) => {
  if (!isEnabledBuild()) return
  const value = new URLSearchParams(search).get(SWITCH_QUERY)
  if (value === 'sidebar' && read(SWITCH_KEY) !== 'on') write(SWITCH_KEY, 'on')
  if (value === 'off' && read(SWITCH_KEY) !== null) write(SWITCH_KEY, null)
}

export const turnPrototypeOff = () => write(SWITCH_KEY, null)

export const useIsPrototypeOn = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => isEnabledBuild() && read(SWITCH_KEY) === 'on',
    () => false,
  )

const parseScenario = (raw: string | null): Scenario => {
  if (!raw) return DEFAULT_SCENARIO
  try {
    const scenario = { ...DEFAULT_SCENARIO, ...(JSON.parse(raw) as Partial<Scenario>) }
    const isKnown =
      (scenario.layout === 'today' || scenario.layout === 'filter') &&
      ['sidebar', 'tabs', 'onePage'].includes(scenario.safeNav) &&
      ['in', 'out', 'guard'].includes(scenario.hypernative) &&
      ACCOUNT_STATES.includes(scenario.account) &&
      PLAN_OPTIONS.some((option) => option.value === scenario.plan)
    return isKnown ? scenario : DEFAULT_SCENARIO
  } catch {
    return DEFAULT_SCENARIO
  }
}

// useSyncExternalStore needs a stable snapshot, so the parsed scenario is cached by its raw string.
let cachedRaw: string | null | undefined
let cachedScenario: Scenario = DEFAULT_SCENARIO
const getScenarioSnapshot = (): Scenario => {
  const raw = read(SCENARIO_KEY)
  if (raw !== cachedRaw) {
    cachedRaw = raw
    cachedScenario = parseScenario(raw)
  }
  return cachedScenario
}

export const useScenario = (): [Scenario, (patch: Partial<Scenario>) => void] => {
  const scenario = useSyncExternalStore(subscribe, getScenarioSnapshot, () => DEFAULT_SCENARIO)
  const update = useCallback(
    (patch: Partial<Scenario>) => write(SCENARIO_KEY, JSON.stringify({ ...getScenarioSnapshot(), ...patch })),
    [],
  )
  return [scenario, update]
}

/** The prototype is on and showing the new shell: one app bar across the top and the new sidebar. */
export const useIsShellOn = (): boolean => {
  const isOn = useIsPrototypeOn()
  const [scenario] = useScenario()
  return isOn && scenario.layout === 'filter'
}
