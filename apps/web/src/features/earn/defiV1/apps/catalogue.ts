import type { SafeApp } from '@safe-global/store/gateway/AUTO_GENERATED/safe-apps'

export type Job = 'grow' | 'trade' | 'pay' | 'govern' | 'build' | 'more'
export type BuiltIn = 'treasury' | 'swap' | 'bridge'
export type AppBadge = 'safe'

export type AppRow = {
  id: string
  name: string
  does: string
  about?: string
  job: Job
  chainIds: string[]
  users?: number
  badge?: AppBadge
  builtIn?: BuiltIn
  app?: SafeApp
  custom?: boolean
}

export type AppGroup = { key: string; title: string; rows: AppRow[] }

export const JOB_ORDER: Job[] = ['grow', 'trade', 'pay', 'govern', 'build', 'more']

type Profile = { job: Job; does: string; about: string; users?: number; badge?: AppBadge }

/** Mock data: our own card one-liners and drawer descriptions, and relative 90-day use. */
export const APP_PROFILES: Record<string, Profile> = {
  'Aave v3': {
    job: 'grow',
    does: 'Lend and borrow crypto',
    about: 'Supply crypto to earn interest, or borrow against it. Aave is a non-custodial lending protocol.',
    users: 765,
  },
  'Lido Staking': {
    job: 'grow',
    does: 'Stake ETH and receive stETH',
    about: 'Stake ETH with Lido and get stETH, which earns staking rewards and stays liquid.',
    users: 180,
  },
  Kiln: {
    job: 'grow',
    does: 'Stake ETH on dedicated validators',
    about: 'Stake ETH in multiples of 32 on validators run for you by Kiln.',
    users: 120,
  },
  'Yearn Vaults': {
    job: 'grow',
    does: 'Earn yield in automated vaults',
    about: 'Deposit into Yearn vaults, which move funds between strategies to earn yield.',
    users: 95,
  },
  'DeFi Saver': {
    job: 'grow',
    does: 'Manage and automate DeFi positions',
    about: 'Manage lending and borrowing positions across protocols, with automation to protect them.',
    users: 88,
  },
  'Idle v4': {
    job: 'grow',
    does: 'Earn yield across lending protocols',
    about: 'Deposit into Idle vaults, which rebalance across lending protocols to earn yield.',
    users: 40,
  },
  dHEDGE: {
    job: 'grow',
    does: 'Invest in managed on-chain funds',
    about: 'Invest in on-chain funds run by managers, or start your own.',
    users: 35,
  },
  'Liquity Frontend': {
    job: 'grow',
    does: 'Borrow LUSD against ETH',
    about: 'Borrow LUSD against your ETH on Liquity. This frontend is hosted on Arweave and ENS.',
    users: 30,
  },
  Oasis: {
    job: 'grow',
    does: 'Borrow DAI against collateral',
    about: 'Lock crypto as collateral in a Maker vault and generate DAI.',
    users: 28,
  },
  PoolTogether: {
    job: 'grow',
    does: 'Save in prize pools',
    about: 'Deposit into prize pools for a chance to win. You can withdraw your deposit at any time.',
    users: 18,
  },
  mStable: {
    job: 'grow',
    does: 'Earn on stablecoins',
    about: 'Swap, lend and earn on stablecoins in one place.',
    users: 12,
  },
  'Alkemi Earn': {
    job: 'grow',
    does: 'Lend and borrow crypto for yield',
    about: 'Lend and borrow crypto and earn yield in Alkemi pools.',
    users: 6,
  },
  CowSwap: {
    job: 'trade',
    does: 'Swap with MEV protection',
    about: 'Swap tokens through batch auctions that match traders directly and protect you from front-running.',
    users: 622,
  },
  Uniswap: {
    job: 'trade',
    does: 'Swap tokens and provide liquidity',
    about: 'Swap tokens or provide liquidity on the Uniswap protocol.',
    users: 355,
  },
  '1inch Network': {
    job: 'trade',
    does: 'Swap across exchanges in one place',
    about: 'Compare rates across many exchanges and swap where the price is best.',
    users: 336,
  },
  Curve: {
    job: 'trade',
    does: 'Swap stablecoins and provide liquidity',
    about: 'Swap stablecoins with low slippage, or provide liquidity to earn fees.',
    users: 140,
  },
  Balancer: {
    job: 'trade',
    does: 'Swap tokens and pool liquidity',
    about: 'Swap tokens and manage liquidity pools on the Balancer protocol.',
    users: 70,
  },
  ParaSwap: {
    job: 'trade',
    does: 'Swap through an exchange aggregator',
    about: 'Get rates from many exchanges in one place and swap at the best one.',
    users: 60,
  },
  Zerion: {
    job: 'trade',
    does: 'Track and trade your portfolio',
    about: 'Track your DeFi portfolio and trade from one place.',
    users: 55,
  },
  'xDai Bridge': {
    job: 'trade',
    does: 'Move DAI to and from Gnosis Chain',
    about: 'Bridge DAI to xDAI on Gnosis Chain, and back.',
    users: 45,
  },
  'Ramp Network': {
    job: 'trade',
    does: 'Buy crypto with a card or bank transfer',
    about: 'Buy crypto with a card or bank transfer and receive it straight in your Safe.',
    users: 25,
  },
  Synthetix: {
    job: 'trade',
    does: 'Stake SNX and earn rewards',
    about: 'Stake SNX to earn rewards from the Synthetix protocol.',
    users: 20,
  },
  Kwenta: {
    job: 'trade',
    does: 'Trade perpetual futures',
    about: 'Trade perpetual futures on crypto, forex, commodities and indices.',
    users: 15,
  },
  '0xPlasma Finance': {
    job: 'trade',
    does: 'Swap and bridge across exchanges',
    about: 'Swap across exchanges and chains, farm yield, and buy crypto with fiat.',
    users: 8,
  },
  'CSV Airdrop': {
    job: 'pay',
    does: 'Send tokens to many addresses from a CSV',
    about: 'Upload a CSV of recipients and amounts, then send every transfer in one transaction.',
    users: 295,
  },
  Sablier: {
    job: 'pay',
    does: 'Stream payments by the second',
    about: 'Stream tokens to anyone by the second, for payroll, vesting or grants.',
    users: 110,
  },
  'Request Invoicing': {
    job: 'pay',
    does: 'Send and pay crypto invoices',
    about: 'Create, send and pay invoices in crypto.',
    users: 90,
  },
  LlamaPay: {
    job: 'pay',
    does: 'Pay salaries as token streams',
    about: 'Stream salaries and other recurring payments by the second.',
    users: 65,
  },
  TokenOps: {
    job: 'pay',
    does: 'Vest and send tokens on a schedule',
    about: 'Set up token vesting and send tokens on a schedule.',
    users: 50,
  },
  'Bitbond Token Tool': {
    job: 'pay',
    does: 'Create tokens and send them out',
    about: 'Create, manage and distribute tokens on EVM chains.',
    users: 22,
  },
  'Gnosis Auction Starter': {
    job: 'pay',
    does: 'Sell tokens in an auction',
    about: 'Start a token auction on Gnosis Auction.',
    users: 10,
  },
  'Safe{Pass}|{DAO}': {
    job: 'govern',
    does: 'Take part in Safe governance and rewards',
    about: 'Get your Safe{Pass}, earn rewards and take part in Safe governance.',
    users: 390,
  },
  Snapshot: {
    job: 'govern',
    does: 'Vote on proposals off-chain',
    about: 'Create proposals and vote on them off-chain, without paying gas.',
    users: 160,
  },
  Zodiac: {
    job: 'govern',
    does: 'Add modules and guards to your Safe',
    about: 'Add Zodiac modules and guards to extend what your Safe can do.',
    users: 150,
  },
  'Revoke.cash': {
    job: 'govern',
    does: 'Review and revoke token approvals',
    about: 'See which apps can spend your tokens and revoke their access.',
    users: 130,
  },
  'Zodiac Roles': {
    job: 'govern',
    does: 'Give members scoped permissions',
    about: 'Give members or bots scoped permissions with the Zodiac Roles modifier.',
    users: 85,
  },
  'Token Approval Manager': {
    job: 'govern',
    does: 'View and revoke token approvals',
    about: 'See all your token approvals and revoke the ones you no longer need.',
    users: 40,
  },
  'ENS App': {
    job: 'govern',
    does: 'Register and manage ENS names',
    about: 'Register ENS names for your Safe and manage them.',
    users: 75,
  },
  'MetaMask Institutional': {
    job: 'govern',
    does: 'Use your Safe in MetaMask Institutional',
    about: 'Set up your Safe in MetaMask Institutional and use it from the MetaMask interface.',
    users: 32,
  },
  'Sygnum Web3 Recovery': {
    job: 'govern',
    does: 'Set up account recovery',
    about: 'Set up recovery for your Safe with Sygnum, a regulated Swiss bank.',
    users: 14,
  },
  OtoCo: {
    job: 'govern',
    does: 'Form a legal entity on-chain',
    about: 'Form and run a legal entity on-chain.',
    users: 5,
  },
  'Transaction Builder': {
    job: 'build',
    does: 'Compose and batch any contract call',
    about: 'Build custom contract calls and batch them into one transaction.',
    users: 954,
    badge: 'safe',
  },
  Furucombo: {
    job: 'build',
    does: 'Combine DeFi actions into one transaction',
    about: 'Combine actions from different DeFi protocols into one transaction.',
    users: 26,
  },
  'Drain Account': {
    job: 'build',
    does: 'Move every asset to another address',
    about: 'Move all your assets to another address in one batch transaction.',
    users: 20,
  },
}

const TAG_JOBS: Record<string, Job> = {
  'transaction-builder': 'build',
  Infrastructure: 'build',
  'DAO Tooling': 'govern',
  'safe-governance-app': 'govern',
  DeFi: 'trade',
  'swap-fallback': 'trade',
  onramp: 'trade',
}

const BUILT_IN_CHAINS = ['1', '10', '100', '137', '8453', '42161']

export const BUILT_INS: AppRow[] = [
  {
    id: 'built-in-treasury',
    builtIn: 'treasury',
    name: 'Deposit',
    does: 'Earn on idle funds',
    job: 'grow',
    chainIds: BUILT_IN_CHAINS,
  },
  {
    id: 'built-in-swap',
    builtIn: 'swap',
    name: 'Swap',
    does: 'Swap tokens at the best route',
    job: 'trade',
    chainIds: BUILT_IN_CHAINS,
  },
  {
    id: 'built-in-bridge',
    builtIn: 'bridge',
    name: 'Bridge',
    does: 'Move funds across networks',
    job: 'trade',
    chainIds: BUILT_IN_CHAINS,
  },
]

export const jobOf = (app: SafeApp): Job =>
  APP_PROFILES[app.name]?.job ?? app.tags.map((tag) => TAG_JOBS[tag]).find(Boolean) ?? 'more'

export const toRow = (app: SafeApp, custom = false): AppRow => {
  const profile = APP_PROFILES[app.name]
  return {
    id: String(app.id),
    name: app.name,
    does: profile?.does ?? app.description,
    about: profile?.about,
    job: jobOf(app),
    chainIds: app.chainIds,
    users: profile?.users,
    badge: profile?.badge,
    app,
    custom,
  }
}

const byRank = (a: AppRow, b: AppRow) => (b.users ?? 0) - (a.users ?? 0) || a.name.localeCompare(b.name)

export const groupApps = (
  rows: AppRow[],
  {
    pinnedIds,
    jobTitle,
    titles,
  }: {
    pinnedIds: Set<number>
    jobTitle: (job: Job) => string
    titles: { pinned: string; custom: string }
  },
): AppGroup[] => {
  const isPinned = (row: AppRow) => Boolean(row.app && pinnedIds.has(row.app.id))
  const listed = rows.filter((row) => !row.custom)
  const rest = listed.filter((row) => !isPinned(row))
  const pinned = { key: 'pinned', title: titles.pinned, rows: listed.filter(isPinned) }
  const groups = JOB_ORDER.map((job) => ({
    key: job,
    title: jobTitle(job),
    rows: rest.filter((row) => row.job === job),
  }))
  const custom = { key: 'custom', title: titles.custom, rows: rows.filter((row) => row.custom) }
  return [pinned, ...groups, custom]
    .filter((group) => group.rows.length > 0)
    .map((group) => ({ ...group, rows: [...group.rows].sort(byRank) }))
}

export type Featured = { row: AppRow; source: 'safe' | 'partner' }

const SAFE_BUILT = ['Transaction Builder', 'CSV Airdrop', 'SafeNet Staking']
const MAX_FEATURED = 3

/** Safe's own apps first, then apps the backend marks as featured partners. */
export const pickFeatured = (apps: SafeApp[]): Featured[] => {
  const safe = SAFE_BUILT.flatMap((name) => apps.filter((app) => app.name === name))
  const partners = apps.filter(
    (app) => (app as SafeApp & { featured?: boolean }).featured && !SAFE_BUILT.includes(app.name),
  )
  return [
    ...safe.map((app) => ({ row: toRow(app), source: 'safe' as const })),
    ...partners.map((app) => ({ row: toRow(app), source: 'partner' as const })),
  ].slice(0, MAX_FEATURED)
}

/** Listed apps are shared by id; custom apps have no stable id, so they travel by URL. */
export const shareParam = (row: AppRow): string => (row.custom ? (row.app?.url ?? '') : row.id)

export const findShared = (rows: AppRow[], param: string): AppRow | undefined =>
  rows.find((row) => row.id === param && !row.custom) ?? rows.find((row) => row.app?.url === param)
