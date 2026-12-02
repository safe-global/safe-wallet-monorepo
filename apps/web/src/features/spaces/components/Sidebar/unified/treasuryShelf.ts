import type { Holding } from './holdings'
import type { MockSafe } from './fixtures'

// The DES-201 shelf, cut down: what the Treasury table lists. Names are real products; rates and exits are made up.

const PROTOCOL_ICONS = 'https://protocol-icons.s3.amazonaws.com/icons'

export type AssetType = 'lending' | 'staking' | 'rwa'

export type Opportunity = {
  id: string
  name: string
  /** Initials when there's no logo. */
  mark: string
  logo?: string
  asset: string
  runBy: string
  type: AssetType
  apy: number
  exit: string
  chainIds: string[]
  kyc?: boolean
  /** Which held tokens are a deposit in it. */
  pattern?: RegExp
}

export const ASSET_TYPES: Record<AssetType, { label: string; hint: string }> = {
  lending: { label: 'Lending', hint: 'Lent out to borrowers for interest' },
  staking: { label: 'Staking', hint: 'Helps secure a network for rewards' },
  rwa: { label: 'RWA', hint: 'Real-world assets, like tokenised funds' },
}

const ETHEREUM = '1'
const BASE = '8453'
const ARBITRUM = '42161'

export const SHELF: Opportunity[] = [
  {
    id: 'aave-usdc',
    name: 'Aave USDC',
    mark: 'A',
    logo: `${PROTOCOL_ICONS}/aave-v3.jpg`,
    asset: 'USDC',
    runBy: 'Aave DAO',
    type: 'lending',
    apy: 0.031,
    exit: 'Instant',
    chainIds: [ETHEREUM, BASE, ARBITRUM],
    pattern: /aave.*usdc|ausdc/i,
  },
  {
    id: 'aave-weth',
    name: 'Aave WETH',
    mark: 'A',
    logo: `${PROTOCOL_ICONS}/aave-v3.jpg`,
    asset: 'ETH',
    runBy: 'Aave DAO',
    type: 'lending',
    apy: 0.021,
    exit: 'Instant',
    chainIds: [ETHEREUM, ARBITRUM],
    pattern: /aave.*w?eth/i,
  },
  {
    id: 'steakhouse-usdc',
    name: 'Steakhouse USDC',
    mark: 'S',
    logo: `${PROTOCOL_ICONS}/morpho-blue.jpg`,
    asset: 'USDC',
    runBy: 'Morpho · Steakhouse',
    type: 'lending',
    apy: 0.054,
    exit: 'Instant',
    chainIds: [ETHEREUM, BASE],
    pattern: /steakhouse.*usdc|steakusdc/i,
  },
  {
    id: 'steakhouse-eth',
    name: 'Steakhouse ETH',
    mark: 'S',
    logo: `${PROTOCOL_ICONS}/morpho-blue.jpg`,
    asset: 'ETH',
    runBy: 'Morpho · Steakhouse',
    type: 'lending',
    apy: 0.042,
    exit: 'Instant',
    chainIds: [ETHEREUM],
    pattern: /steakhouse.*eth/i,
  },
  {
    id: 'gauntlet-usdc',
    name: 'Gauntlet USDC Prime',
    mark: 'G',
    logo: `${PROTOCOL_ICONS}/morpho-blue.jpg`,
    asset: 'USDC',
    runBy: 'Morpho · Gauntlet',
    type: 'lending',
    apy: 0.051,
    exit: 'Instant',
    chainIds: [ETHEREUM, BASE],
    pattern: /gauntlet/i,
  },
  {
    id: 'lido-steth',
    name: 'Lido staked ETH',
    mark: 'L',
    logo: `${PROTOCOL_ICONS}/lido.jpg`,
    asset: 'ETH',
    runBy: 'Lido DAO',
    type: 'staking',
    apy: 0.029,
    exit: '1–5 days',
    chainIds: [ETHEREUM],
    pattern: /lido|steth/i,
  },
  {
    id: 't-bill',
    name: 'Tokenised T-bill fund',
    mark: 'T',
    asset: 'USDC',
    runBy: 'Regulated fund manager',
    type: 'rwa',
    apy: 0.039,
    exit: 'Same day',
    chainIds: [ETHEREUM, BASE],
    kyc: true,
  },
  {
    id: 'kiln',
    name: 'Kiln native staking',
    mark: 'K',
    logo: `${PROTOCOL_ICONS}/kiln.jpg`,
    asset: 'ETH',
    runBy: 'Kiln',
    type: 'staking',
    apy: 0.03,
    exit: 'Queue',
    chainIds: [ETHEREUM],
  },
  {
    id: 'spark-usdc',
    name: 'Spark savings USDC',
    mark: 'S',
    logo: `${PROTOCOL_ICONS}/spark.jpg`,
    asset: 'USDC',
    runBy: 'Spark',
    type: 'lending',
    apy: 0.045,
    exit: 'Instant',
    chainIds: [ETHEREUM, BASE, ARBITRUM],
  },
  {
    id: 'compound-usdc',
    name: 'Compound USDC',
    mark: 'C',
    logo: `${PROTOCOL_ICONS}/compound-v3.jpg`,
    asset: 'USDC',
    runBy: 'Compound',
    type: 'lending',
    apy: 0.038,
    exit: 'Instant',
    chainIds: [ETHEREUM, BASE, ARBITRUM],
  },
]

export type Position = { invested: number; earned: number; safes: MockSafe[] }

export type ShelfRow = Opportunity & { position?: Position }

/** Made up: what each deposit has earned so far, as about five months at its rate. */
const EARNED_SHARE_OF_YEAR = 5 / 12

/** A deposit the shelf doesn't list still gets a row, named after the token. */
const fromHolding = (holding: Holding): Opportunity => ({
  id: holding.name,
  name: holding.name,
  mark: holding.name.charAt(0),
  logo: holding.logoUri,
  asset: holding.symbol,
  runBy: holding.protocol ?? 'Vault',
  type: 'lending',
  apy: holding.apy ?? 0,
  exit: 'Instant',
  chainIds: [ETHEREUM],
})

/** Your deposits (biggest first), then the rest of the shelf as opportunities (best rate first). */
export const buildShelf = (holdings: Holding[]): { deposits: ShelfRow[]; opportunities: ShelfRow[] } => {
  const byId = new Map<string, ShelfRow>()
  holdings
    .filter((h) => h.isDeposit)
    .forEach((h) => {
      const opportunity = SHELF.find((o) => o.pattern?.test(h.name)) ?? fromHolding(h)
      const row = byId.get(opportunity.id) ?? { ...opportunity, position: { invested: 0, earned: 0, safes: [] } }
      const position = row.position as Position
      position.invested += h.value
      position.earned += h.value * (h.apy ?? opportunity.apy) * EARNED_SHARE_OF_YEAR
      if (!position.safes.includes(h.safe)) position.safes.push(h.safe)
      byId.set(opportunity.id, row)
    })
  const deposits = [...byId.values()].sort((a, b) => (b.position?.invested ?? 0) - (a.position?.invested ?? 0))
  const opportunities = SHELF.filter((o) => !byId.has(o.id)).sort((a, b) => b.apy - a.apy)
  return { deposits, opportunities }
}
