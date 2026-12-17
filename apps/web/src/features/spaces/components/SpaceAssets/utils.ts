import type { Protocol } from '@safe-global/store/gateway/AUTO_GENERATED/positions'
import { getReadablePositionType } from '@safe-global/utils/features/positions'
import type { PortfolioBalances } from '@safe-global/utils/hooks/portfolioBalances'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { safeFormatUnits } from '@safe-global/utils/utils/formatters'
import type { SafeItem } from '@safe-global/views/hooks/safes/types'

/** A Space Safe address and the networks it is on, in the Space's sort order */
export type AssetsSafe = { address: string; chainIds: string[]; name?: string }

export type AssetsFilters = { safes: string[]; chainIds: string[] }

export const NO_ASSETS_FILTERS: AssetsFilters = { safes: [], chainIds: [] }

export type AssetsSummary = { tokens: number; positions: number }

export type ChainAssetsState = 'pending' | 'loading' | 'error' | 'ready' | 'inactive' | 'unsupported'

/** A token or a position of one Safe on one network */
export type AssetHolding = {
  id: string
  safeAddress: string
  chainId: string
  /** What groups the same asset across Safes and networks */
  assetKey: string
  name: string
  symbol: string
  logoUri?: string
  isPosition: boolean
  /** "Token", or the position's type */
  type: string
  protocol?: string
  /** In the token's smallest unit; negative for a loan */
  amount: bigint
  decimals: number
  fiat: number
  /** The 24h price change, in the unit the gateway sends */
  change?: number
}

export type ChainAssetsReport = {
  state: ChainAssetsState
  holdings?: AssetHolding[]
  /** Loaded, but some of its assets failed and are left out */
  isPartial?: boolean
  /** Its failed part is being loaded again */
  isRetrying?: boolean
}

export type ChainAssetsLoad = {
  skip: boolean
  isUnsupported: boolean
  isDeployed: boolean
  isLoading: boolean
  hasBalances: boolean
  hasError: boolean
}

export const toChainAssetsState = (load: ChainAssetsLoad): ChainAssetsState => {
  if (load.skip) {
    return 'pending'
  }
  if (load.isUnsupported) {
    return 'unsupported'
  }
  if (!load.isDeployed) {
    return 'inactive'
  }
  if (load.hasBalances && !load.isLoading) {
    return 'ready'
  }
  return load.hasError ? 'error' : 'loading'
}

export const toAssetsKey = (chainId: string, address: string): string => `${chainId}:${address.toLowerCase()}`

export const toAssetsSafes = (
  safeItems: (Pick<SafeItem, 'chainId' | 'address'> & Partial<Pick<SafeItem, 'name'>>)[],
): AssetsSafe[] => {
  const byAddress = new Map<string, AssetsSafe>()
  for (const { chainId, address, name } of safeItems) {
    const key = address.toLowerCase()
    const safe = byAddress.get(key) ?? { address, chainIds: [] }
    if (!safe.chainIds.includes(chainId)) {
      safe.chainIds.push(chainId)
    }
    if (!safe.name && name) {
      safe.name = name
    }
    byAddress.set(key, safe)
  }
  return [...byAddress.values()]
}

export const hasAssetsFilters = (filters: AssetsFilters): boolean =>
  filters.safes.length > 0 || filters.chainIds.length > 0

export const filterAssetsSafes = (safes: AssetsSafe[], filters: AssetsFilters): AssetsSafe[] =>
  safes
    .filter(({ address }) => filters.safes.length === 0 || filters.safes.some((safe) => sameAddress(safe, address)))
    .map((safe) =>
      filters.chainIds.length === 0
        ? safe
        : { ...safe, chainIds: safe.chainIds.filter((chainId) => filters.chainIds.includes(chainId)) },
    )
    .filter(({ chainIds }) => chainIds.length > 0)

const toNumber = (value: string | number | undefined): number => {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

const toChange = (value: string | null | undefined): number | undefined => {
  if (value === null || value === undefined || value === '') {
    return undefined
  }
  const number = Number(value)
  return Number.isFinite(number) ? number : undefined
}

const toUnits = (balance: string): bigint => {
  try {
    return BigInt(balance)
  } catch {
    return 0n
  }
}

type TokenInfo = PortfolioBalances['items'][number]['tokenInfo'] & { trusted?: boolean }

// Only native tokens and tokens the portfolio marks trusted are summed by symbol: anyone can deploy a token called USDC
const tokenKey = (chainId: string, tokenInfo: TokenInfo, isTestnet: boolean): string => {
  const isNative = tokenInfo.type === 'NATIVE_TOKEN'
  // Testnet tokens are worth nothing, so Sepolia ETH or USDC is never summed with the mainnet one
  if (isTestnet) {
    return isNative ? `${chainId}:native` : `${chainId}:${tokenInfo.address.toLowerCase()}`
  }
  return isNative || tokenInfo.trusted === true
    ? tokenInfo.symbol.toUpperCase()
    : `${chainId}:${tokenInfo.address.toLowerCase()}`
}

export const toHoldings = (
  safeAddress: string,
  chainId: string,
  balances: PortfolioBalances | undefined,
  protocols: Protocol[] | undefined,
  isTestnet = false,
): AssetHolding[] => {
  const prefix = toAssetsKey(chainId, safeAddress)
  const tokens = (balances?.items ?? [])
    .filter((item) => item.balance !== '0')
    .map((item) => ({
      id: `${prefix}:token:${item.tokenInfo.address}`,
      safeAddress,
      chainId,
      assetKey: tokenKey(chainId, item.tokenInfo, isTestnet),
      name: item.tokenInfo.name,
      symbol: item.tokenInfo.symbol,
      logoUri: item.tokenInfo.logoUri || undefined,
      isPosition: false,
      type: 'Token',
      amount: toUnits(item.balance),
      decimals: item.tokenInfo.decimals ?? 0,
      fiat: toNumber(item.fiatBalance),
      change: toChange(item.fiatBalance24hChange),
    }))
  const positions = (protocols ?? []).flatMap((protocol) =>
    protocol.items.flatMap((group, groupIndex) =>
      group.items.map((position, index) => ({
        id: `${prefix}:position:${protocol.protocol}:${groupIndex}:${index}:${position.tokenInfo.address}`,
        safeAddress,
        chainId,
        assetKey: isTestnet
          ? `${chainId}:${position.tokenInfo.symbol.toUpperCase()}`
          : position.tokenInfo.symbol.toUpperCase(),
        name: position.tokenInfo.name,
        symbol: position.tokenInfo.symbol,
        logoUri: position.tokenInfo.logoUri || undefined,
        isPosition: true,
        type: getReadablePositionType(position.position_type),
        protocol: protocol.protocol_metadata.name,
        // A loan's balance is what is owed, so it takes away from the asset as its value does
        amount: (position.position_type === 'loan' ? -1n : 1n) * toUnits(position.balance),
        decimals: position.tokenInfo.decimals ?? 0,
        fiat: toNumber(position.fiatBalance),
        change: toChange(position.fiatBalance24hChange),
      })),
    ),
  )
  return [...tokens, ...positions]
}

export const summarizeHoldings = (holdings: AssetHolding[]): AssetsSummary =>
  holdings.reduce(
    (sum, { isPosition, fiat }) =>
      isPosition ? { ...sum, positions: sum.positions + fiat } : { ...sum, tokens: sum.tokens + fiat },
    { tokens: 0, positions: 0 },
  )

/** Whether the shown networks are still loading, and whether some failed and are left out */
export const aggregateReports = (reports: (ChainAssetsReport | undefined)[]) => ({
  isLoading: reports.some((report) => !report || report.state === 'pending' || report.state === 'loading'),
  loadingCount: reports.filter((report) => !report || report.state === 'pending' || report.state === 'loading').length,
  isPartial: reports.some(
    (report) => !!report && (report.state === 'error' || report.state === 'unsupported' || !!report.isPartial),
  ),
})

// Tokens and each kind of position stay apart, so staked ETH isn't summed into the wallet's ETH
export const toRowId = (holding: AssetHolding): string =>
  [
    holding.isPosition ? 'positions' : 'tokens',
    [holding.assetKey, holding.type, holding.protocol ?? ''].join('|'),
  ].join(':')

export type HoldingsSearch = {
  holdings: AssetHolding[]
  /** The rows kept for their Safes or networks rather than their asset, so open to show them */
  expandedRowIds: Set<string>
}

const matchesEvery = (words: string[], texts: string[]) => {
  const text = texts.join(' ').toLowerCase()
  return words.every((word) => text.includes(word))
}

const assetTexts = (holding: AssetHolding) => [holding.name, holding.symbol, holding.type, holding.protocol ?? '']

/**
 * Keeps every holding of an asset whose name, symbol, type or protocol matches every word of the search,
 * and otherwise only the holdings whose Safe or network matches, their rows expanded
 */
export const searchHoldings = (
  holdings: AssetHolding[],
  search: string,
  describe: (holding: AssetHolding) => string[],
): HoldingsSearch => {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) {
    return { holdings, expandedRowIds: new Set() }
  }

  const assetRows = new Set(holdings.filter((holding) => matchesEvery(words, assetTexts(holding))).map(toRowId))
  const byHolder = new Set(
    holdings.filter(
      (holding) =>
        !assetRows.has(toRowId(holding)) &&
        matchesEvery(words, [...assetTexts(holding), holding.safeAddress, ...describe(holding)]),
    ),
  )
  return {
    holdings: holdings.filter((holding) => assetRows.has(toRowId(holding)) || byHolder.has(holding)),
    expandedRowIds: new Set([...byHolder].map(toRowId)),
  }
}

/** What one Safe holds of a row's asset on one network */
export type NetworkShare = {
  chainId: string
  amount: string
  fiat: number
  /** Of the row's whole amount, from 0 to 1; undefined when that is zero */
  share?: number
}

/** What one Safe holds of a row's asset, across its networks */
export type SafeShare = {
  safeAddress: string
  chainIds: string[]
  amount: string
  fiat: number
  /** Of the row's whole amount, from 0 to 1; undefined when that is zero */
  share?: number
  /** Highest balance first */
  networks: NetworkShare[]
}

/** An asset summed across the Safes and networks that hold it */
export type HoldingsRow = {
  id: string
  assetKey: string
  name: string
  symbol: string
  logoUri?: string
  type: string
  protocol?: string
  chainIds: string[]
  /** Highest balance first */
  safes: SafeShare[]
  /** In units, summed exactly */
  amount: string
  fiat: number
  /** The 24h change of its holdings, weighted by their value; undefined when none has one */
  change?: number
  /** Value per unit, averaged across its networks; undefined without a value or an amount */
  price?: number
}

export type HoldingsGroup = {
  id: 'tokens' | 'positions'
  rows: HoldingsRow[]
  chainIds: string[]
  fiat: number
}

const byKey = <T>(items: T[], keyOf: (item: T) => string): Map<string, T[]> => {
  const map = new Map<string, T[]>()
  for (const item of items) {
    const key = keyOf(item)
    map.set(key, [...(map.get(key) ?? []), item])
  }
  return map
}

const sumFiat = (items: AssetHolding[]) => items.reduce((total, item) => total + item.fiat, 0)

const maxDecimals = (items: AssetHolding[]) => Math.max(0, ...items.map((item) => item.decimals))

// The same asset can have other decimals on another network, so amounts are scaled to the largest
const sumUnits = (items: AssetHolding[], decimals: number): bigint =>
  items.reduce((acc, item) => acc + item.amount * 10n ** BigInt(decimals - item.decimals), 0n)

const sumAmount = (items: AssetHolding[]): string => {
  const decimals = maxDecimals(items)
  return safeFormatUnits(sumUnits(items, decimals), decimals)
}

const unique = (values: string[]) => [...new Set(values)]

const SHARE_PRECISION = 1_000_000n

const shareOf = (part: bigint, total: bigint): number | undefined =>
  total === 0n ? undefined : Number((part * SHARE_PRECISION) / total) / Number(SHARE_PRECISION)

const abs = (value: bigint) => (value < 0n ? -value : value)

/** Highest balance first, by size so the largest debt leads too; then highest value */
const byBalance = <T extends { units: bigint; fiat: number }>(a: T, b: T) => {
  const diff = abs(b.units) - abs(a.units)
  return diff === 0n ? b.fiat - a.fiat : diff > 0n ? 1 : -1
}

const toSafeShares = (items: AssetHolding[]): SafeShare[] => {
  const decimals = maxDecimals(items)
  const total = sumUnits(items, decimals)
  const shareOfItems = (shareItems: AssetHolding[]) => {
    const units = sumUnits(shareItems, decimals)
    return { units, amount: sumAmount(shareItems), fiat: sumFiat(shareItems), share: shareOf(units, total) }
  }

  return [...byKey(items, (item) => item.safeAddress.toLowerCase()).values()]
    .map((safeItems) => ({
      safeAddress: safeItems[0].safeAddress,
      chainIds: unique(safeItems.map((item) => item.chainId)),
      ...shareOfItems(safeItems),
      networks: [...byKey(safeItems, (item) => item.chainId).entries()]
        .map(([chainId, chainItems]) => ({ chainId, ...shareOfItems(chainItems) }))
        .sort(byBalance)
        .map(({ units: _units, ...network }) => network),
    }))
    .sort(byBalance)
    .map(({ units: _units, ...safe }) => safe)
}

const weightedChange = (items: AssetHolding[]): number | undefined => {
  const withChange = items.filter((item) => item.change !== undefined)
  const weight = withChange.reduce((total, item) => total + Math.abs(item.fiat), 0)
  if (withChange.length === 0) {
    return undefined
  }
  if (weight === 0) {
    return withChange[0].change
  }
  return withChange.reduce((total, item) => total + (item.change ?? 0) * Math.abs(item.fiat), 0) / weight
}

// Holdings without a price come with no value: leave them out, or they would pull the average down
const priceOf = (items: AssetHolding[]): number | undefined => {
  const priced = items.filter((item) => item.fiat !== 0)
  const amount = Number(sumAmount(priced))
  return priced.length === 0 || amount === 0 ? undefined : Math.abs(sumFiat(priced) / amount)
}

const toRow = (id: string, items: AssetHolding[]): HoldingsRow => {
  const [first] = [...items].sort((a, b) => b.fiat - a.fiat)
  return {
    id,
    assetKey: first.assetKey,
    name: first.name,
    symbol: first.symbol,
    logoUri: first.logoUri ?? items.find((item) => item.logoUri)?.logoUri,
    type: first.type,
    protocol: first.protocol,
    chainIds: unique(items.map((item) => item.chainId)),
    safes: toSafeShares(items),
    amount: sumAmount(items),
    fiat: sumFiat(items),
    change: weightedChange(items),
    price: priceOf(items),
  }
}

/** Tokens, then positions, each asset summed across Safes and networks, largest value first, debts by size */
export const groupHoldings = (holdings: AssetHolding[]): HoldingsGroup[] =>
  (['tokens', 'positions'] as const)
    .map((id) => {
      const items = holdings.filter((holding) => holding.isPosition === (id === 'positions'))
      return {
        id,
        rows: [...byKey(items, toRowId).entries()]
          .map(([rowId, rowItems]) => toRow(rowId, rowItems))
          .sort((a, b) => Math.abs(b.fiat) - Math.abs(a.fiat)),
        chainIds: unique(items.map((item) => item.chainId)),
        fiat: sumFiat(items),
      }
    })
    .filter((group) => group.rows.length > 0)
