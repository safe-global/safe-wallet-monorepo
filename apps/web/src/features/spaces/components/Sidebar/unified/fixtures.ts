import type { Context, PlanState, SafeCount, Scenario, Tier, WorkspaceId } from './scenario'

/** `safe` is the URL form, `<chain>:<address>`. Threshold, owners and balance are made up. */
export type MockSafe = { name: string; safe: string; threshold: number; owners: number; balance: number }

// Public Sepolia test Safes from cypress/fixtures/safes/static.js, so every page loads real data without login.
const NAMED_SAFES: MockSafe[] = [
  {
    name: 'Core funds',
    safe: 'sep:0xBd69b0a9DC90eB6F9bAc3E4a5875f437348b6415',
    threshold: 3,
    owners: 5,
    balance: 1264300,
  },
  {
    name: 'Ops payroll',
    safe: 'sep:0x5912f6616c84024cD1aff0D5b55bb36F5180fFdb',
    threshold: 2,
    owners: 3,
    balance: 182450,
  },
  // Nobody named this one, so it goes by its short address, as production shows an unnamed Safe.
  { name: '', safe: 'sep:0x03042B890b99552b60A073F808100517fb148F60', threshold: 2, owners: 4, balance: 96020 },
  { name: 'Vesting', safe: 'sep:0x33C4AA5729D91FfB3B87AEf8a324bb6304Fb905c', threshold: 3, owners: 4, balance: 740000 },
  {
    name: 'Marketing',
    safe: 'sep:0xBb26E3717172d5000F87DeFd391994f789D80aEB',
    threshold: 2,
    owners: 3,
    balance: 41800,
  },
  {
    name: 'Market making',
    safe: 'sep:0x6E834E9D04ad6b26e1525dE1a37BFd9b215f40B7',
    threshold: 2,
    owners: 2,
    balance: 310500,
  },
  {
    name: 'Security council',
    safe: 'sep:0xBf30F749FC027a5d79c4710D988F0D3C8e217A4F',
    threshold: 4,
    owners: 7,
    balance: 12900,
  },
  {
    name: 'Bug bounty',
    safe: 'sep:0x9190cc22D592dDcf396Fa616ce84a9978fD96Fc9',
    threshold: 2,
    owners: 3,
    balance: 58000,
  },
  {
    name: 'Liquidity',
    safe: 'sep:0x98705770aF3b18db0a64597F6d4DCe825915fec0',
    threshold: 3,
    owners: 5,
    balance: 502700,
  },
  { name: 'Reserve', safe: 'sep:0xc2F3645bfd395516d1a18CA6ad9298299d328C01', threshold: 3, owners: 5, balance: 880000 },
  { name: 'Savings', safe: 'sep:0xFFfaC243A24EecE6553f0Da278322aCF1Fb6CeF1', threshold: 1, owners: 2, balance: 23450 },
  {
    name: 'Cold storage',
    safe: 'sep:0xe41D568F5040FD9adeE8B64200c6B7C363C68c41',
    threshold: 2,
    owners: 3,
    balance: 154000,
  },
]

const shortSafeName = (safe: string): string => {
  const address = safe.split(':').pop() ?? safe
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

const SAFES: MockSafe[] = NAMED_SAFES.map((s) => (s.name ? s : { ...s, name: shortSafeName(s.safe) }))

export const getMockSafes = (count: SafeCount): MockSafe[] => SAFES.slice(0, count)

// My accounts. Core funds comes first and is in the Workspace too, as a Safe can be in both.
const PERSONAL_ORDER = [0, 10, 11, 1, 2, 3, 4, 5, 6, 7, 8, 9]

export const getPersonalSafes = (count: SafeCount = 3): MockSafe[] =>
  PERSONAL_ORDER.slice(0, count).map((index) => SAFES[index])

const isSameSafe = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()

export const findMockSafe = (safe: string | undefined): MockSafe | undefined =>
  safe ? SAFES.find((s) => isSameSafe(s.safe, safe)) : undefined

/** Pinned Safes first, in the order they were pinned, then the rest in their own order. */
export const orderByPins = (safes: MockSafe[], pinned: string[]): MockSafe[] => [
  ...pinned.flatMap((p) => safes.filter((s) => isSameSafe(s.safe, p))),
  ...safes.filter((s) => !pinned.some((p) => isSameSafe(s.safe, p))),
]

/** Made up for the Safe switcher: the networks each Safe is on, what waits for signatures, and Safes not verified yet. */
const NETWORKS_BY_NAME: Record<string, string[]> = {
  'Core funds': ['11155111', '1', '8453'],
  '0x0304…8F60': ['11155111', '42161'],
  Liquidity: ['11155111', '10'],
}
const PENDING_BY_NAME: Record<string, number> = { 'Core funds': 2, 'Ops payroll': 1, Vesting: 3 }
const UNVERIFIED_PERSONAL = ['Cold storage']

export type SafeSwitcherDetails = { chainIds: string[]; pending: number; isUnverified: boolean }

export const getSafeSwitcherDetails = (safe: MockSafe, isPersonal: boolean): SafeSwitcherDetails => ({
  chainIds: NETWORKS_BY_NAME[safe.name] ?? ['11155111'],
  pending: PENDING_BY_NAME[safe.name] ?? 0,
  isUnverified: isPersonal && UNVERIFIED_PERSONAL.includes(safe.name),
})

/** `0xBd69…6415`, without the chain prefix: the network shows beside it. */
export const shortAddress = (safe: string): string => {
  const address = getSafeAddress(safe)
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

/** The address part of `<chain>:<address>`. */
export const getSafeAddress = (safe: string): string => safe.split(':').pop() ?? safe

export const formatSafeCount = (count: number): string => `${count} ${count === 1 ? 'Safe' : 'Safes'}`

/** The open Safe's name, or a short address for a Safe outside the scenario (any bookmarked URL still works). */
export const getSafeName = (safe: string | undefined): string => {
  if (!safe) return 'Safe Account'
  const known = findMockSafe(safe)
  if (known) return known.name
  const address = getSafeAddress(safe)
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

/** `sep:0xBd69…6415`, or the whole `<chain>:<address>` when `isFull`. */
export const formatSafeAddress = (safe: string, isFull = false): string => {
  if (isFull) return safe
  const [prefix, address = ''] = safe.includes(':') ? safe.split(':') : ['', safe]
  const short = `${address.slice(0, 6)}…${address.slice(-4)}`
  return prefix ? `${prefix}:${short}` : short
}

export const TIERS: Tier[] = ['free', 'pro', 'business', 'enterprise']

/** One made-up Workspace per tier. */
export const WORKSPACE_NAMES: Record<Tier, string> = {
  free: 'Side project',
  pro: 'Studio',
  business: 'Acme',
  enterprise: 'Foundation',
}

export const ACCOUNTS_NAME = 'My accounts'

/** Made up: no Workspace has this id. */
export const MOCK_SPACE_ID = '00000000-0000-4000-8000-000000000042'

export const TRIAL_CTA = 'Try Pro free for 30 days, no card'

const TRIAL_ENDS: Partial<Record<PlanState, string>> = {
  'trial-22': 'Nov 20',
  trial: 'Nov 6',
  'trial-3': 'Nov 1',
  'trial-last': 'today',
}

export type PlanSummary = {
  /** Short line under the Workspace name in the switcher. */
  label: string
  /** Shorter still, for where the Safe count sits beside it. */
  short?: string
  /** The plan's name, for the badge beside the workspace name. */
  badge: string
  /** The plan includes the Workspace items. */
  hasPro: boolean
  tone: 'neutral' | 'pro' | 'warning'
  /** One line for the switcher menu and the Plan item. */
  detail: string
}

const TIER_NAMES: Record<Tier, string> = {
  free: 'Free',
  pro: 'Starter',
  business: 'Business',
  enterprise: 'Enterprise',
}

/** A Workspace on the Free plan: it groups Safes and invites a team. Views across Safes start on Starter. */
const getFreeWorkspaceSummary = (safeCount: SafeCount): PlanSummary => ({
  label: `Free · ${formatSafeCount(safeCount)}`,
  short: 'Free',
  badge: 'Free',
  hasPro: false,
  tone: 'neutral',
  detail: 'Free plan. Group your Safes and invite your team.',
})

export const getPlanSummary = (plan: PlanState, safeCount: SafeCount, tier: Tier = 'business'): PlanSummary => {
  if (tier === 'free' && plan !== 'free') return getFreeWorkspaceSummary(safeCount)
  const badge = TIER_NAMES[tier]
  switch (plan) {
    case 'free':
      return {
        label: 'Free',
        badge: 'Free',
        hasPro: false,
        tone: 'neutral',
        detail: 'Safe Pro features are not on your plan.',
      }
    case 'trial-22':
      return {
        label: `Pro trial · ends ${TRIAL_ENDS['trial-22']}`,
        badge,
        hasPro: true,
        tone: 'pro',
        detail: 'All Pro features, free until Nov 20.',
      }
    case 'trial':
      return {
        label: `Pro trial · ends ${TRIAL_ENDS.trial}`,
        badge,
        hasPro: true,
        tone: 'pro',
        detail: 'All Pro features, free until Nov 6.',
      }
    case 'trial-3':
      return {
        label: '3 days left in trial',
        badge,
        hasPro: true,
        tone: 'warning',
        detail: `Your Pro trial ends ${TRIAL_ENDS['trial-3']}.`,
      }
    case 'trial-last':
      return {
        label: 'Pro trial ends today',
        badge,
        hasPro: true,
        tone: 'warning',
        detail: 'Your Pro trial ends today.',
      }
    case 'paid':
      return {
        label: `${badge} · ${Math.max(safeCount, 10)} Safes`,
        short: badge,
        badge,
        hasPro: true,
        tone: 'pro',
        detail: `${badge} plan, renews Nov 29.`,
      }
    case 'trial-ended':
      return {
        label: 'Free · trial ended',
        badge: 'Free',
        hasPro: false,
        tone: 'neutral',
        detail: 'Your Pro trial ended Oct 27. Your Workspace data is kept for 90 days.',
      }
  }
}

export const TRIAL_LENGTH = 30

/** How loud the trial reminder is: a line, a card, a warning card, the last day, or the trial has ended. */
export type TrialStage = 'line' | 'card' | 'warning' | 'lastDay' | 'ended'

export type TrialStatus = {
  stage: TrialStage
  daysLeft: number
  /** The tier the trial is for, as the user will buy it. */
  tierName: string
}

const TRIAL_STAGES: Partial<Record<PlanState, { stage: TrialStage; daysLeft: number }>> = {
  'trial-22': { stage: 'line', daysLeft: 22 },
  trial: { stage: 'card', daysLeft: 8 },
  'trial-3': { stage: 'warning', daysLeft: 3 },
  'trial-last': { stage: 'lastDay', daysLeft: 0 },
  'trial-ended': { stage: 'ended', daysLeft: 0 },
}

/** The open Workspace's trial, or null outside a trial: in My accounts, on the Free tier, or once paid. */
export const getTrialStatus = (scenario: Scenario): TrialStatus | null => {
  const trial = TRIAL_STAGES[scenario.plan]
  if (!trial || !isInWorkspace(scenario) || scenario.tier === 'free') return null
  return { ...trial, tierName: TIER_NAMES[scenario.tier] }
}

export const ACCOUNTS_SUMMARY: PlanSummary = {
  label: 'Free',
  badge: 'Free',
  hasPro: false,
  tone: 'neutral',
  detail: 'The Safe Accounts you own or watch. Free, with no workspace needed.',
}

/** A Workspace exists once a Pro trial has started, so Free has only My accounts. */
export const hasWorkspace = (plan: PlanState): boolean => plan !== 'free'

export const isInWorkspace = ({ plan, context }: Scenario): boolean => hasWorkspace(plan) && context === 'workspace'

/** What the open context includes: My accounts is always Free, the Workspace follows its plan. */
export const getActiveSummary = (scenario: Scenario): PlanSummary =>
  isInWorkspace(scenario) ? getPlanSummary(scenario.plan, scenario.safes, scenario.tier) : ACCOUNTS_SUMMARY

/** A row of the workspace switcher: My accounts, or the example Workspace of one tier. */
export type MockWorkspace = { id: WorkspaceId; context: Context; name: string; summary: PlanSummary; safes: MockSafe[] }

/** My accounts, then one Workspace per tier. The Plan state applies to the open Workspace; the others are paid. */
export const getMockWorkspaces = ({ plan, safes, tier }: Scenario): MockWorkspace[] => [
  {
    id: 'accounts',
    context: 'accounts',
    name: ACCOUNTS_NAME,
    summary: ACCOUNTS_SUMMARY,
    safes: getPersonalSafes(safes),
  },
  ...(hasWorkspace(plan)
    ? TIERS.map((id) => ({
        id,
        context: 'workspace' as const,
        name: WORKSPACE_NAMES[id],
        summary: getPlanSummary(id === tier ? plan : 'paid', safes, id),
        safes: getMockSafes(safes),
      }))
    : []),
]

type AvatarColor = { bg: string; fg: string; darkBg: string; darkFg: string }

/** Pro Workspace avatars, from the address book tag palette: the swatch with tag text in light, tag colours in dark. */
const WORKSPACE_COLORS: AvatarColor[] = [
  { bg: '#D3DEEA', fg: '#4F5C6B', darkBg: '#292E34', darkFg: '#CDD5DE' }, // Slate
  { bg: '#F5D6C1', fg: '#775136', darkBg: '#392A21', darkFg: '#E7CFBF' }, // Clay
  { bg: '#FFCCE3', fg: '#8E3665', darkBg: '#422232', darkFg: '#F9C2DB' }, // Rose
  { bg: '#FFBEFC', fg: '#80357F', darkBg: '#3D233C', darkFg: '#EEC5EC' }, // Orchid
  { bg: '#EAD9FE', fg: '#6F4198', darkBg: '#352644', darkFg: '#DFC9F9' }, // Lilac
  { bg: '#BEC6FF', fg: '#403CAA', darkBg: '#262950', darkFg: '#CAD1FF' }, // Iris
  { bg: '#B7D2FE', fg: '#184DA3', darkBg: '#1A2D4E', darkFg: '#BDD6FE' }, // Cobalt
  { bg: '#C8EAFF', fg: '#086990', darkBg: '#0F3243', darkFg: '#AEDCF6' }, // Sky
  { bg: '#98F2E4', fg: '#05665D', darkBg: '#0D3530', darkFg: '#A8E2D9' }, // Lagoon
]

/** The same Workspace name always gets the same colour. */
export const getWorkspaceColor = (name: string): AvatarColor => {
  const sum = [...name].reduce((total, char) => total + char.charCodeAt(0), 0)
  return WORKSPACE_COLORS[sum % WORKSPACE_COLORS.length]
}
