import type { Holding } from './holdings'
import type { MockSafe } from './fixtures'
import { CHAIN_IDS, OPPORTUNITIES } from './defi/opportunities'
import { sponsoredFirst } from './defi/shelf'
import type { Opportunity } from './defi/types'

// The DES-201 shelf, plus the vaults the demo's real Safe holds. Names are real products; figures are made up.

const PROTOCOL_ICONS = 'https://protocol-icons.s3.amazonaws.com/icons'

const AAVE = OPPORTUNITIES.find((o) => o.id === 'aave-usdc') as Opportunity

const morphoVault = (id: string, name: string, curator: string, asset: string, apy: number): Opportunity => ({
  ...AAVE,
  incentive: undefined,
  id,
  name,
  mark: name.slice(0, 2),
  logo: `${PROTOCOL_ICONS}/morpho-blue.jpg`,
  runBy: 'Morpho',
  curator,
  category: 'yield',
  asset,
  holds: `${name} shares, redeemable for ${asset}`,
  apy,
  audits: ['Spearbit', 'Cantina'],
  liveSince: '2024-03',
  chains: ['Ethereum', 'Base'],
  tvl: 400_000_000,
  managementFee: 0,
  protocolFee: 'None on this vault',
  yieldSource: `Interest from ${asset} lent through Morpho markets the curator picks.`,
  operators: `${curator} (curator), Morpho (protocol)`,
  onShelf: false,
})

const EXTRA: Opportunity[] = [
  {
    ...AAVE,
    incentive: undefined,
    id: 'aave-weth',
    name: 'Aave WETH',
    asset: 'ETH',
    holds: 'aWETH, redeemable 1:1 for ETH',
    apy: 0.021,
    chains: ['Ethereum', 'Arbitrum'],
    onShelf: false,
  },
  morphoVault('steakhouse-usdc', 'Steakhouse USDC', 'Steakhouse', 'USDC', 0.054),
  morphoVault('steakhouse-eth', 'Steakhouse ETH', 'Steakhouse', 'ETH', 0.042),
  morphoVault('gauntlet-usdc', 'Gauntlet USDC Prime', 'Gauntlet', 'USDC', 0.051),
]

export const CATALOGUE: Opportunity[] = [...OPPORTUNITIES, ...EXTRA]

/** Which held token is a deposit in which opportunity. */
const MATCHES: { pattern: RegExp; id: string }[] = [
  { pattern: /aave.*usdc|ausdc/i, id: 'aave-usdc' },
  { pattern: /aave.*w?eth/i, id: 'aave-weth' },
  { pattern: /steakhouse.*usdc|steakusdc/i, id: 'steakhouse-usdc' },
  { pattern: /steakhouse.*eth/i, id: 'steakhouse-eth' },
  { pattern: /gauntlet/i, id: 'gauntlet-usdc' },
  { pattern: /lido|steth/i, id: 'lido-steth' },
]

/** `bySafe`: what each Safe holds in it, biggest first once built. */
export type Position = {
  invested: number
  earned: number
  safes: MockSafe[]
  bySafe: { safe: MockSafe; invested: number; earned: number }[]
}

/** `viaApp`: opened in an app Safe doesn't list, so it can only be managed there. */
export type ShelfRow = Opportunity & { position?: Position; viaApp?: boolean }

/** Made up: what each deposit has earned so far, as about five months at its rate. */
const EARNED_SHARE_OF_YEAR = 5 / 12

/** A deposit the shelf doesn't know still gets a row, named after the token. */
const fromHolding = (holding: Holding): ShelfRow => ({
  viaApp: true,
  ...AAVE,
  incentive: undefined,
  id: holding.name,
  name: holding.name,
  mark: holding.name.slice(0, 2),
  logo: holding.logoUri,
  runBy: holding.protocol ?? 'Vault',
  asset: holding.symbol,
  holds: holding.symbol,
  apy: holding.apy ?? 0,
  chains: ['Ethereum'],
  onShelf: false,
})

/** The shelf's opportunity a held deposit is in, or a stand-in for one opened through an app. */
export const opportunityFor = (holding: Holding): ShelfRow => {
  const id = MATCHES.find(({ pattern }) => pattern.test(holding.name))?.id
  return CATALOGUE.find((o) => o.id === id) ?? fromHolding(holding)
}

/** Your positions (biggest first), then what's on the shelf and not yet deposited in: sponsored first, then best rate. */
export const buildShelf = (holdings: Holding[]): { deposits: ShelfRow[]; opportunities: ShelfRow[] } => {
  const byId = new Map<string, ShelfRow>()
  holdings
    .filter((h) => h.isDeposit)
    .forEach((h) => {
      const opportunity = opportunityFor(h)
      const row = byId.get(opportunity.id) ?? {
        ...opportunity,
        position: { invested: 0, earned: 0, safes: [], bySafe: [] },
      }
      const position = row.position as Position
      position.invested += h.value
      position.earned += h.value * (h.apy ?? opportunity.apy) * EARNED_SHARE_OF_YEAR
      if (!position.safes.includes(h.safe)) position.safes.push(h.safe)
      const earned = h.value * (h.apy ?? opportunity.apy) * EARNED_SHARE_OF_YEAR
      const inSafe = position.bySafe.find((entry) => entry.safe === h.safe)
      if (inSafe) {
        inSafe.invested += h.value
        inSafe.earned += earned
      } else position.bySafe.push({ safe: h.safe, invested: h.value, earned })
      byId.set(opportunity.id, row)
    })
  byId.forEach((row) => row.position?.bySafe.sort((x, y) => y.invested - x.invested))
  const deposits = [...byId.values()].sort((a, b) => (b.position?.invested ?? 0) - (a.position?.invested ?? 0))
  const opportunities = sponsoredFirst(
    CATALOGUE.filter((o) => o.onShelf && !byId.has(o.id)).sort((a, b) => b.apy - a.apy),
  )
  return { deposits, opportunities }
}

/** The chain's id for its logo, or its name when the demo has no id for it. */
export const chainIdsOf = (row: Opportunity): string[] => row.chains.map((chain) => CHAIN_IDS[chain] ?? chain)
