import {
  SAMPLE_CURRENCIES,
  SAMPLE_DEFAULT_CURRENCY,
  SAMPLE_NOW_TIME,
  SAMPLE_PRICE_SCALES,
  type SampleAsset,
  type SampleCurrency,
  type SampleCurrencyChange,
  type SampleSafe,
} from './sampleData'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/** A date on the Reports page: Now, or a month end. */
export type ReportPoint = {
  id: string
  shortLabel: string
  label: string
  /** The statement subtitle. */
  asOf: string
  asOfIso: string
  fileDate: string
  step: number
  priceScale: number
  isNow: boolean
}

export type Holding = {
  safeName: string
  safeAddress: string
  network: string
  chainId: number
  logoUri: string
  type: SampleAsset['type']
  protocol: string
  symbol: string
  name: string
  tokenAddress: string
  quantity: number
  price: number
  value: number
}

export type Snapshot = {
  point: ReportPoint
  currency: SampleCurrency
  safes: SampleSafe[]
  unreadAddresses: string[]
  holdings: Holding[]
}

export type GroupTotal = { key: string; holding?: Holding; quantity: number; value: number }

const pad = (value: number): string => String(value).padStart(2, '0')
const lastDay = (year: number, month: number): number => new Date(Date.UTC(year, month + 1, 0)).getUTCDate()

export const dayText = (isoDate: string): string =>
  `${Number(isoDate.slice(8, 10))} ${MONTHS[Number(isoDate.slice(5, 7)) - 1]} ${isoDate.slice(0, 4)}`

/** The last day of today's month, written out: the day a trial that ends this month ends. */
export const monthEndText = (today: string): string => {
  const year = Number(today.slice(0, 4))
  const month = Number(today.slice(5, 7)) - 1
  return `${lastDay(year, month)} ${MONTHS[month]} ${year}`
}

/** Newest first: Now, then up to `count` month ends. */
export const reportPoints = (today: string, count: number): ReportPoint[] => {
  const year = Number(today.slice(0, 4))
  const month = Number(today.slice(5, 7)) - 1
  const monthEnds = Array.from({ length: count }, (_, index): ReportPoint => {
    const total = year * 12 + month - (index + 1)
    const endYear = Math.floor(total / 12)
    const endMonth = total % 12
    const nextYear = Math.floor((total + 1) / 12)
    const nextMonth = (total + 1) % 12
    const step = total % SAMPLE_PRICE_SCALES.length
    const label = `End of ${MONTHS[endMonth]} ${endYear}`
    const pricedAt = `Prices at 00:00 UTC on 1 ${MONTHS[nextMonth]} ${nextYear}`
    return {
      id: `${endYear}-${pad(endMonth + 1)}`,
      shortLabel: MONTHS[endMonth].slice(0, 3),
      label,
      asOf: `${label}. ${pricedAt}.`,
      asOfIso: `${nextYear}-${pad(nextMonth + 1)}-01T00:00:00Z`,
      fileDate: `${endYear}-${pad(endMonth + 1)}-${pad(lastDay(endYear, endMonth))}`,
      step,
      priceScale: SAMPLE_PRICE_SCALES[step],
      isNow: false,
    }
  })
  const now: ReportPoint = {
    id: 'now',
    shortLabel: 'Now',
    label: 'Now',
    asOf: `As of ${dayText(today)}, ${SAMPLE_NOW_TIME} UTC`,
    asOfIso: `${today}T${SAMPLE_NOW_TIME}:22Z`,
    fileDate: today,
    step: SAMPLE_PRICE_SCALES.length,
    priceScale: 1,
    isNow: true,
  }
  return [now, ...monthEnds]
}

export const findCurrency = (code: string): SampleCurrency =>
  SAMPLE_CURRENCIES.find((currency) => currency.code === code) ?? SAMPLE_DEFAULT_CURRENCY

/** Now uses the Workspace currency; a month end keeps the currency in force when it was captured. */
export const currencyAt = (point: ReportPoint, history: SampleCurrencyChange[]): SampleCurrency => {
  const date = point.asOfIso.slice(0, 10)
  const inForce = point.isNow ? history.at(-1) : history.filter((change) => change.from <= date).at(-1)
  return findCurrency(inForce?.code ?? SAMPLE_DEFAULT_CURRENCY.code)
}

// Sample quantities move a few percent per month so the change column has something to show.
const quantityAt = (safeIndex: number, safe: SampleSafe, chainId: number, asset: SampleAsset, step: number): number => {
  if (safe.isStatic || asset.quantity === 0) return asset.quantity
  const drift = ((safeIndex * 7 + chainId + asset.symbol.length * 3 + step * 5) % 7) - 3
  return asset.quantity * (1 + 0.03 * drift)
}

// A month end converts with that month's rate, so a past total does not move with today's rate.
const rateAt = (point: ReportPoint, currency: SampleCurrency): number => {
  if (currency.usdPrice) return 1 / (currency.usdPrice * point.priceScale)
  if (!currency.perUsd || currency.perUsd === 1) return 1
  return currency.perUsd * (1 + 0.008 * (((point.step * 3) % 5) - 2))
}

const cents = (value: number): number => Number(value.toFixed(2))

export const buildSnapshot = (
  point: ReportPoint,
  safes: SampleSafe[],
  currency: SampleCurrency,
  unreadSafeNames: string[] = [],
): Snapshot => {
  const rate = rateAt(point, currency)
  const isUnread = (safe: SampleSafe) => unreadSafeNames.includes(safe.name)
  const holdings = safes.flatMap((safe, safeIndex) =>
    isUnread(safe)
      ? []
      : safe.chains.flatMap((chain) =>
          chain.assets.map((asset): Holding => {
            const quantity = quantityAt(safeIndex, safe, chain.chainId, asset, point.step)
            const priceUsd = asset.priceUsd === 1 ? 1 : asset.priceUsd * point.priceScale
            return {
              safeName: safe.name,
              safeAddress: safe.address,
              network: chain.name,
              chainId: chain.chainId,
              logoUri: chain.logoUri,
              type: asset.type,
              protocol: asset.protocol,
              symbol: asset.symbol,
              name: asset.name,
              tokenAddress: asset.tokenAddress,
              quantity,
              price: cents(priceUsd) * rate,
              value: cents(quantity * priceUsd) * rate,
            }
          }),
        ),
  )
  return { point, currency, safes, unreadAddresses: safes.filter(isUnread).map((safe) => safe.address), holdings }
}

export const totalValue = (snapshot: Snapshot): number =>
  snapshot.holdings.reduce((sum, holding) => sum + holding.value, 0)

export const safeKey = (holding: Holding): string => holding.safeAddress
export const networkKey = (holding: Holding): string => `${holding.safeAddress}|${holding.chainId}`
export const assetKey = (holding: Holding): string => `${holding.symbol}|${holding.type}|${holding.protocol}`

/** Largest value first; equal values keep the order they were met in. */
export const groupTotals = (holdings: Holding[], keyOf: (holding: Holding) => string): GroupTotal[] => {
  const groups = new Map<string, GroupTotal>()
  for (const holding of holdings) {
    const key = keyOf(holding)
    const group = groups.get(key) ?? { key, holding, quantity: 0, value: 0 }
    group.quantity += holding.quantity
    group.value += holding.value
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => b.value - a.value)
}

/** Two dates compare only in the same currency and when every Safe account was read on both. */
export const isComparable = (current: Snapshot, previous?: Snapshot): previous is Snapshot =>
  previous !== undefined &&
  previous.currency.code === current.currency.code &&
  current.unreadAddresses.length === 0 &&
  previous.unreadAddresses.length === 0
