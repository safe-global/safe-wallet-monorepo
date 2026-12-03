import type {
  BalanceStatement,
  ReportAssetLine,
  ReportChange,
  ReportChart,
  ReportNetworkLine,
  ReportRow,
  ReportSafeLine,
  StatementGroup,
} from '@safe-global/views/features/spaces/components/Reports/types'
import type { ChainInfo } from '@safe-global/views/features/spaces/types'
import { shortenAddress } from '@safe-global/utils/utils/formatters'

import { SAMPLE_WORKSPACE_NAME, SAMPLE_WORKSPACE_SLUG, type SampleCurrency } from './sampleData'
import {
  assetKey,
  groupTotals,
  isComparable,
  networkKey,
  totalValue,
  type GroupTotal,
  type Holding,
  type Snapshot,
} from './reportSnapshots'

const CRYPTO_DECIMALS = 4
const MINUS = '−'
const DASH: ReportChange = { amount: '—', tone: 'muted' }
const NO_CHANGE: ReportChange = { amount: 'No change', tone: 'muted' }
const quantity = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 })

const fiat = (currency: SampleCurrency): Intl.NumberFormat =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.code })

export const formatMoney = (value: number, currency: SampleCurrency): string => {
  const text = currency.usdPrice
    ? `${Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: CRYPTO_DECIMALS, maximumFractionDigits: CRYPTO_DECIMALS })} ${currency.code}`
    : fiat(currency).format(Math.abs(value))
  return value < 0 ? `${MINUS}${text}` : text
}

/** What the copy button puts on the clipboard: no symbol, no thousands separator, dot decimal. */
export const toCopyValue = (value: number, currency: SampleCurrency): string =>
  value.toFixed(currency.usdPrice ? CRYPTO_DECIMALS : (fiat(currency).resolvedOptions().maximumFractionDigits ?? 2))

const sign = (value: number): string => (value > 0 ? '+' : MINUS)
const tone = (value: number): ReportChange['tone'] => (value > 0 ? 'up' : 'down')

/** `delta` undefined means the two dates do not compare. */
export const formatChange = (delta: number | undefined, base: number, currency: SampleCurrency): ReportChange => {
  if (delta === undefined) return DASH
  if (Math.abs(delta) < 0.005) return NO_CHANGE
  return {
    amount: `${sign(delta)}${formatMoney(Math.abs(delta), currency)}`,
    percent: base > 0 ? `${sign(delta)}${((Math.abs(delta) / base) * 100).toFixed(1)}%` : undefined,
    tone: tone(delta),
  }
}

/** What came in minus what went out, without the price effect. */
export const formatQuantityChange = (delta: number | undefined, symbol: string): ReportChange => {
  if (delta === undefined) return DASH
  if (Math.abs(delta) < 0.00005) return NO_CHANGE
  return { amount: `${sign(delta)}${quantity.format(Math.abs(delta))} ${symbol}`, tone: tone(delta) }
}

const toChain = (holding: Pick<Holding, 'chainId' | 'network' | 'logoUri'>): ChainInfo => ({
  chainId: String(holding.chainId),
  chainName: holding.network,
  chainLogoUri: holding.logoUri,
  shortName: holding.network.toLowerCase(),
})

const valuesByKey = (groups: GroupTotal[]): Map<string, GroupTotal> =>
  new Map(groups.map((group) => [group.key, group]))

const changeAgainst = (
  group: GroupTotal,
  before: Map<string, GroupTotal> | undefined,
  currency: SampleCurrency,
): ReportChange => {
  if (!before) return DASH
  const previous = before.get(group.key)?.value ?? 0
  return formatChange(group.value - previous, Math.abs(previous), currency)
}

const holdingsOf = (snapshot: Snapshot, safeAddress: string): Holding[] =>
  snapshot.holdings.filter((holding) => holding.safeAddress === safeAddress)

const sumValues = (holdings: Holding[]): number => holdings.reduce((sum, holding) => sum + holding.value, 0)

const safeAccountLines = (current: Snapshot, previous?: Snapshot): ReportSafeLine[] => {
  const before = previous ? valuesByKey(groupTotals(previous.holdings, networkKey)) : undefined
  const currency = current.currency
  const lines = current.safes.map((safe) => {
    const isUnavailable = current.unreadAddresses.includes(safe.address)
    const value = sumValues(holdingsOf(current, safe.address))
    const previousValue = previous ? sumValues(holdingsOf(previous, safe.address)) : undefined
    const byNetwork = groupTotals(holdingsOf(current, safe.address), networkKey)
    const chains = safe.chains.map((chain) =>
      toChain({ chainId: chain.chainId, network: chain.name, logoUri: chain.logoUri }),
    )
    const ordered = byNetwork.length
      ? byNetwork.map((group) => chains.find((chain) => chain.chainId === String(group.holding?.chainId)) as ChainInfo)
      : chains
    const isMultiNetwork = safe.chains.length > 1
    const line: ReportSafeLine = {
      // Includes the date, so a Safe account opened under one month stays closed under another.
      id: `${current.point.id}|${safe.address}`,
      name: safe.name,
      address: shortenAddress(safe.address),
      networks: ordered,
      networkLabel: isMultiNetwork ? `${safe.chains.length} networks` : safe.chains[0].name,
      change:
        isUnavailable || previousValue === undefined
          ? DASH
          : formatChange(value - previousValue, Math.abs(previousValue), currency),
      balance: formatMoney(value, currency),
      balanceCopyValue: toCopyValue(value, currency),
      isUnavailable,
      networkLines:
        isMultiNetwork && !isUnavailable
          ? byNetwork.map((group): ReportNetworkLine => ({
              id: group.key,
              network: toChain(group.holding as Holding),
              change: changeAgainst(group, before, currency),
              balance: formatMoney(group.value, currency),
              balanceCopyValue: toCopyValue(group.value, currency),
            }))
          : [],
    }
    return { line, value }
  })
  return lines.sort((a, b) => b.value - a.value).map(({ line }) => line)
}

const assetLines = (current: Snapshot, previous?: Snapshot): ReportAssetLine[] => {
  const before = previous ? valuesByKey(groupTotals(previous.holdings, assetKey)) : undefined
  return groupTotals(current.holdings, assetKey).map((group) => {
    const holding = group.holding as Holding
    return {
      id: group.key,
      symbol: holding.symbol,
      kind: holding.type === 'position' ? `${holding.protocol} position` : 'Token',
      quantity: quantity.format(group.quantity),
      quantityChange: formatQuantityChange(
        before ? group.quantity - (before.get(group.key)?.quantity ?? 0) : undefined,
        holding.symbol,
      ),
      balance: formatMoney(group.value, current.currency),
      balanceCopyValue: toCopyValue(group.value, current.currency),
    }
  })
}

/** Newest first. Each row compares with the row below it. */
export const toReportRows = (snapshots: Snapshot[]): ReportRow[] =>
  snapshots.map((snapshot, index) => {
    const older = snapshots[index + 1]
    const previous = isComparable(snapshot, older) ? older : undefined
    const total = totalValue(snapshot)
    const read = snapshot.safes.length - snapshot.unreadAddresses.length
    const code = snapshot.currency.code
    return {
      id: snapshot.point.id,
      label: snapshot.point.label,
      safeAccounts: snapshot.unreadAddresses.length > 0 ? `${read} of ${snapshot.safes.length}` : `${read}`,
      currency: code,
      lockedCurrencyHint: snapshot.point.isNow
        ? undefined
        : `Locked. This month end was captured in ${code} and does not change.`,
      change: previous ? formatChange(total - totalValue(previous), totalValue(previous), snapshot.currency) : DASH,
      total: formatMoney(total, snapshot.currency),
      totalCopyValue: toCopyValue(total, snapshot.currency),
      bySafeAccount: safeAccountLines(snapshot, previous),
      byAsset: assetLines(snapshot, previous),
    }
  })

const PLOT_HEIGHT = 84
const PLOT_COLUMN = 100

/**
 * Oldest first, left to right. Heights follow the US dollar totals so a currency change does not
 * bend the line; each tooltip shows the total in its own currency.
 */
export const toReportChart = (snapshots: Snapshot[], usdSnapshots: Snapshot[]): ReportChart => {
  const ordered = [...snapshots].reverse()
  const usd = [...usdSnapshots].reverse().map(totalValue)
  const high = Math.max(...usd)
  const low = Math.min(...usd)
  const ys = usd.map(
    (value) => PLOT_HEIGHT - 10 - (high === low ? 0.5 : (value - low) / (high - low)) * (PLOT_HEIGHT - 24),
  )
  const xs = ordered.map((_, index) => (index + 0.5) * PLOT_COLUMN)
  const y = (index: number) => ys[index].toFixed(1)
  const linePath = xs
    .map((x, index) =>
      index === 0
        ? `M${x},${y(0)}`
        : `C${xs[index - 1] + PLOT_COLUMN / 2},${y(index - 1)} ${x - PLOT_COLUMN / 2},${y(index)} ${x},${y(index)}`,
    )
    .join(' ')
  return {
    viewBox: `0 0 ${ordered.length * PLOT_COLUMN} ${PLOT_HEIGHT}`,
    linePath,
    areaPath: `${linePath} L${xs.at(-1)},${PLOT_HEIGHT} L${xs[0]},${PLOT_HEIGHT} Z`,
    points: ordered.map((snapshot, index) => ({
      id: snapshot.point.id,
      label: snapshot.point.shortLabel,
      tooltipTitle: snapshot.point.label,
      value: formatMoney(totalValue(snapshot), snapshot.currency),
      dotTop: `${((ys[index] / PLOT_HEIGHT) * 100).toFixed(2)}%`,
      isCurrent: snapshot.point.isNow,
    })),
  }
}

export const reportFileName = (snapshot: Snapshot): string =>
  `safe-balances_${SAMPLE_WORKSPACE_SLUG}_${snapshot.point.fileDate}.csv`

export const toBalanceStatement = (snapshot: Snapshot): BalanceStatement => {
  const currency = snapshot.currency
  const groups = snapshot.safes
    .map((safe): StatementGroup & { value: number } => {
      const holdings = holdingsOf(snapshot, safe.address)
      const value = sumValues(holdings)
      return {
        id: safe.address,
        name: safe.name,
        address: shortenAddress(safe.address),
        value,
        subtotal: formatMoney(value, currency),
        isUnavailable: snapshot.unreadAddresses.includes(safe.address),
        lines: holdings.map((holding) => ({
          id: `${holding.chainId}|${assetKey(holding)}`,
          asset: holding.symbol,
          protocol: holding.type === 'position' ? holding.protocol : undefined,
          network: holding.network,
          quantity: quantity.format(holding.quantity),
          price: formatMoney(holding.price, currency),
          balance: formatMoney(holding.value, currency),
        })),
      }
    })
    .sort((a, b) => b.value - a.value)

  return {
    workspaceName: SAMPLE_WORKSPACE_NAME,
    asOf: snapshot.point.asOf,
    total: formatMoney(totalValue(snapshot), currency),
    totalCopyValue: toCopyValue(totalValue(snapshot), currency),
    fileName: reportFileName(snapshot),
    groups: groups.map(({ value: _value, ...group }) => group),
  }
}
