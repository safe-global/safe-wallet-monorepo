import { useMemo } from 'react'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useVisibleBalances } from '@/hooks/useVisibleBalances'
import { getSafeAddress, type MockSafe } from './fixtures'

// The open Safe's holdings are real; every other Safe's are a made-up mix scaled to its mock balance.

export type PositionKind = 'deposit' | 'liquidity' | 'debt'

export type Holding = {
  /** The Safe holding it. */
  safe: MockSafe
  name: string
  symbol: string
  logoUri?: string
  /** Token amount as text, e.g. "1.6K ETH". Left out for the mock mix. */
  amount?: string
  value: number
  /** Deposited somewhere that earns, as opposed to sitting idle. */
  isDeposit: boolean
  /** Held in a protocol rather than as a token. Debt counts against the total. */
  position?: PositionKind
  protocol?: string
  /** Yearly rate, as a fraction: 0.041 is 4.1%. */
  apy?: number
}

const PROTOCOLS: { pattern: RegExp; protocol: string; apy: number }[] = [
  { pattern: /aave/i, protocol: 'Aave', apy: 0.031 },
  { pattern: /morpho|steakhouse|gauntlet/i, protocol: 'Morpho', apy: 0.054 },
  { pattern: /lido|steth/i, protocol: 'Lido', apy: 0.029 },
  { pattern: /compound/i, protocol: 'Compound', apy: 0.038 },
  { pattern: /vault/i, protocol: 'Vault', apy: 0.045 },
]

const findProtocol = (name: string) => PROTOCOLS.find(({ pattern }) => pattern.test(name))

const ASSETS_CDN = 'https://safe-transaction-assets.safe.global'
const tokenLogo = (address: string) => `${ASSETS_CDN}/tokens/logos/${address}.png`
const USDC_LOGO = tokenLogo('0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48')
const ETH_LOGO = `${ASSETS_CDN}/chains/1/currency_logo.png`

type MixItem = {
  name: string
  symbol: string
  logoUri?: string
  share: number
  position?: PositionKind
  protocol?: string
  apy?: number
}

const MIX: MixItem[] = [
  { name: 'USD Coin', symbol: 'USDC', logoUri: USDC_LOGO, share: 0.36 },
  { name: 'Ether', symbol: 'ETH', logoUri: ETH_LOGO, share: 0.2 },
  { name: 'Tether USD', symbol: 'USDT', share: 0.1 },
  {
    name: 'Wrapped BTC',
    symbol: 'WBTC',
    share: 0.06,
  },
  {
    name: 'Aave v3 USDC',
    position: 'deposit',
    symbol: 'aUSDC',
    logoUri: USDC_LOGO,
    share: 0.16,
    protocol: 'Aave',
    apy: 0.031,
  },
  {
    name: 'Steakhouse USDC Morpho Vault',
    position: 'deposit',
    symbol: 'steakUSDC',
    logoUri: USDC_LOGO,
    share: 0.08,
    protocol: 'Morpho',
    apy: 0.054,
  },
  {
    name: 'Lido staked ETH',
    position: 'deposit',
    symbol: 'stETH',
    logoUri: ETH_LOGO,
    share: 0.04,
    protocol: 'Lido',
    apy: 0.029,
  },
  // Opened in an app Safe doesn't list, so Treasury can only send you there.
  { name: 'Pendle PT USDe', symbol: 'PT-USDe', share: 0.03, position: 'deposit', protocol: 'Pendle', apy: 0.071 },
  // Positions that aren't deposits: they count in Assets, not in Treasury.
  {
    name: 'Uniswap v3 USDC/ETH',
    symbol: 'UNI-V3-POS',
    logoUri: ETH_LOGO,
    share: 0.03,
    position: 'liquidity',
    protocol: 'Uniswap',
  },
  {
    name: 'Aave v3 USDC debt',
    symbol: 'variableDebtUSDC',
    logoUri: USDC_LOGO,
    share: -0.02,
    position: 'debt',
    protocol: 'Aave',
  },
]

/** Every third Safe has deposited nothing, so Treasury has idle funds to show. */
const getMockHoldings = (safe: MockSafe, index: number, logos: Map<string, string>): Holding[] => {
  const hasDeposits = index % 3 !== 2
  const idleBoost = MIX.filter((m) => m.position).reduce((sum, m) => sum + m.share, 0)
  return MIX.filter((m) => hasDeposits || !m.position).map((m) => ({
    safe,
    name: m.name,
    symbol: m.symbol,
    logoUri: logos.get(m.symbol) ?? m.logoUri,
    value: safe.balance * (m.share + (!hasDeposits && m.symbol === 'USDC' ? idleBoost : 0)),
    isDeposit: m.position === 'deposit',
    position: m.position,
    protocol: m.protocol,
    apy: m.apy,
  }))
}

export type HoldingsSummary = {
  holdings: Holding[]
  total: number
  deposited: number
  /** Everything held in a protocol: deposits, liquidity, less debt. */
  positions: number
  /** Held as plain tokens. */
  idle: number
  /** Weighted yearly rate on what's deposited. */
  apy: number
  /** Expected yearly earnings at today's rates. */
  yearly: number
}

export const summarise = (holdings: Holding[]): HoldingsSummary => {
  const total = holdings.reduce((sum, h) => sum + h.value, 0)
  const deposits = holdings.filter((h) => h.isDeposit)
  const deposited = deposits.reduce((sum, h) => sum + h.value, 0)
  const yearly = deposits.reduce((sum, h) => sum + h.value * (h.apy ?? 0), 0)
  const positions = holdings.filter((h) => h.position).reduce((sum, h) => sum + h.value, 0)
  return {
    holdings,
    total,
    deposited,
    positions,
    idle: total - positions,
    apy: deposited ? yearly / deposited : 0,
    yearly,
  }
}

const formatAmount = (balance: string, decimals: number | undefined): string => {
  const amount = Number(balance) / 10 ** (decimals ?? 18)
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(amount)
}

/** The open Safe's real tokens, with Aave, Morpho and vault tokens read as deposits. */
const useRealHoldings = (safe: MockSafe | undefined): Holding[] => {
  const { balances } = useVisibleBalances()
  return useMemo(
    () =>
      safe
        ? balances.items
            .map(({ tokenInfo, balance, fiatBalance }) => {
              const match = findProtocol(tokenInfo.name)
              return {
                safe,
                name: tokenInfo.name,
                symbol: tokenInfo.symbol,
                logoUri: tokenInfo.logoUri,
                amount: `${formatAmount(balance, tokenInfo.decimals)} ${tokenInfo.symbol}`,
                value: Number(fiatBalance) || 0,
                isDeposit: !!match,
                position: match ? ('deposit' as const) : undefined,
                protocol: match?.protocol,
                apy: match?.apy,
              }
            })
            .filter((h) => h.value > 0)
            .sort((a, b) => b.value - a.value)
        : [],
    [balances.items, safe],
  )
}

/** The open Safe's holdings, real where the Safe has a balance, otherwise its mock mix. */
export const useSafeHoldings = (safe: MockSafe | undefined): HoldingsSummary => {
  const real = useRealHoldings(safe)
  return useMemo(() => {
    if (real.length || !safe) return summarise(real)
    return summarise(getMockHoldings(safe, 0, new Map()))
  }, [real, safe])
}

/** Every Safe in the Workspace. The Safe the app has loaded keeps its real holdings; the rest are the mock mix. */
export const useWorkspaceHoldings = (safes: MockSafe[]): HoldingsSummary => {
  const { safe: loaded } = useSafeInfo()
  const loadedAddress = loaded.address.value?.toLowerCase()
  const loadedSafe = safes.find((s) => getSafeAddress(s.safe).toLowerCase() === loadedAddress)
  const real = useRealHoldings(loadedSafe)
  return useMemo(() => {
    const logos = new Map(real.filter((h) => h.logoUri).map((h) => [h.symbol, h.logoUri as string]))
    const holdings = safes.flatMap((safe, index) =>
      safe === loadedSafe && real.length ? real : getMockHoldings(safe, index, logos),
    )
    return summarise(holdings)
  }, [safes, loadedSafe, real])
}

export const formatApy = (apy: number): string => `${(apy * 100).toFixed(1)}%`
