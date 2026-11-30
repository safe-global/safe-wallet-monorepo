import type {
  BalanceStatement,
  ReportBar,
  ReportBreakdownLine,
  ReportRow,
  StatementGroup,
} from '@safe-global/views/features/spaces/components/Reports/types'
import { shortenAddress } from '@safe-global/utils/utils/formatters'

import { SAMPLE_WORKSPACE_NAME, SAMPLE_WORKSPACE_SLUG, type SampleCurrency } from './sampleData'
import {
  assetKey,
  groupTotals,
  isComparable,
  safeKey,
  totalValue,
  type GroupTotal,
  type Holding,
  type Snapshot,
} from './reportSnapshots'

const NO_CHANGE_SHOWN = '—'

const CRYPTO_DECIMALS = 4
const quantity = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 })
const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1, minimumFractionDigits: 1 })

const fiat = (currency: SampleCurrency): Intl.NumberFormat =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.code })

export const formatMoney = (value: number, currency: SampleCurrency): string =>
  currency.usdPrice
    ? `${value.toLocaleString('en-US', { minimumFractionDigits: CRYPTO_DECIMALS, maximumFractionDigits: CRYPTO_DECIMALS })} ${currency.code}`.replace(
        '-',
        '−',
      )
    : fiat(currency).format(value).replace('-', '−')

/** What the copy button puts on the clipboard: no symbol, no thousands separator, dot decimal. */
export const toCopyValue = (value: number, currency: SampleCurrency): string =>
  value.toFixed(currency.usdPrice ? CRYPTO_DECIMALS : fiat(currency).resolvedOptions().maximumFractionDigits)

const sign = (value: number): string => (value > 0 ? '+' : '−')

const formatChange = (
  delta: number | undefined,
  base: number,
  currency: SampleCurrency,
): Pick<ReportBreakdownLine, 'change' | 'changePercent'> => {
  if (delta === undefined) return { change: NO_CHANGE_SHOWN }
  if (formatMoney(Math.abs(delta), currency) === formatMoney(0, currency)) return { change: 'No change' }
  return {
    change: `${sign(delta)}${formatMoney(Math.abs(delta), currency)}`,
    changePercent: base > 0 ? `${sign(delta)}${percent.format(Math.abs(delta) / base)}` : undefined,
  }
}

const toLines = (
  current: Snapshot,
  previous: Snapshot | undefined,
  keyOf: (holding: Holding) => string,
  describe: (group: GroupTotal) => Pick<ReportBreakdownLine, 'name' | 'detail' | 'quantity'>,
): ReportBreakdownLine[] => {
  const before = new Map(previous ? groupTotals(previous, keyOf).map((group) => [group.key, group.value]) : [])
  return groupTotals(current, keyOf).map((group) => ({
    id: group.key,
    ...describe(group),
    ...formatChange(
      previous ? group.value - (before.get(group.key) ?? 0) : undefined,
      Math.abs(before.get(group.key) ?? 0),
      current.currency,
    ),
    value: formatMoney(group.value, current.currency),
  }))
}

const safeAccountLines = (current: Snapshot, previous?: Snapshot): ReportBreakdownLine[] => {
  const withHoldings = toLines(current, previous, safeKey, ({ holding }) => ({
    name: holding.safeName,
    detail: shortenAddress(holding.safeAddress),
  }))
  const listed = new Set(withHoldings.map((line) => line.id))
  const withoutHoldings = current.safes
    .filter((safe) => !listed.has(safe.address))
    .map((safe): ReportBreakdownLine => {
      const isUnavailable = current.unreadAddresses.includes(safe.address)
      return {
        id: safe.address,
        name: safe.name,
        detail: shortenAddress(safe.address),
        change: previous && !isUnavailable ? 'No change' : NO_CHANGE_SHOWN,
        value: formatMoney(0, current.currency),
        isUnavailable,
      }
    })
  return [...withHoldings, ...withoutHoldings]
}

const assetLines = (current: Snapshot, previous?: Snapshot): ReportBreakdownLine[] =>
  toLines(current, previous, assetKey, (group) => ({
    name: group.holding.symbol,
    detail: group.holding.type === 'position' ? `${group.holding.protocol} position` : 'Token',
    quantity: quantity.format(group.quantity),
  }))

export const toReportRows = (snapshots: Snapshot[]): ReportRow[] =>
  snapshots.map((snapshot, index) => {
    const older = snapshots[index + 1]
    const previous = isComparable(snapshot, older) ? older : undefined
    const total = totalValue(snapshot)
    const read = snapshot.safes.length - snapshot.unreadAddresses.length
    return {
      id: snapshot.month.id,
      label: snapshot.month.label,
      safeAccounts: snapshot.unreadAddresses.length > 0 ? `${read} of ${snapshot.safes.length}` : `${read}`,
      ...formatChange(
        previous ? total - totalValue(previous) : undefined,
        previous ? totalValue(previous) : 0,
        snapshot.currency,
      ),
      total: formatMoney(total, snapshot.currency),
      totalCopyValue: toCopyValue(total, snapshot.currency),
      bySafeAccount: safeAccountLines(snapshot, previous),
      byAsset: assetLines(snapshot, previous),
    }
  })

/** Oldest first, so the chart reads left to right. */
export const toReportBars = (snapshots: Snapshot[]): ReportBar[] => {
  const highest = Math.max(...snapshots.map(totalValue))
  return [...snapshots].reverse().map((snapshot) => ({
    id: snapshot.month.id,
    label: snapshot.month.shortLabel,
    tooltipTitle: snapshot.month.label,
    value: formatMoney(totalValue(snapshot), snapshot.currency),
    heightPercent: Math.max(4, Math.round((totalValue(snapshot) / highest) * 75)),
    isCurrent: snapshot.month.id === snapshots[0].month.id,
  }))
}

export const reportFileName = (snapshot: Snapshot): string =>
  `safe-balances_${SAMPLE_WORKSPACE_SLUG}_${snapshot.month.fileDate}.csv`

export const toBalanceStatement = (snapshot: Snapshot): BalanceStatement => {
  const subtotals = new Map(groupTotals(snapshot, safeKey).map((group) => [group.key, group.value]))
  const groups = snapshot.safes
    .map((safe): StatementGroup & { value: number } => ({
      id: safe.address,
      name: safe.name,
      address: shortenAddress(safe.address),
      value: subtotals.get(safe.address) ?? 0,
      subtotal: formatMoney(subtotals.get(safe.address) ?? 0, snapshot.currency),
      isUnavailable: snapshot.unreadAddresses.includes(safe.address),
      lines: snapshot.holdings
        .filter((holding) => holding.safeAddress === safe.address)
        .map((holding) => ({
          id: `${holding.chainId}|${assetKey(holding)}`,
          asset: holding.symbol,
          protocol: holding.type === 'position' ? holding.protocol : undefined,
          network: holding.network,
          quantity: quantity.format(holding.quantity),
          price: formatMoney(holding.price, snapshot.currency),
          value: formatMoney(holding.value, snapshot.currency),
        })),
    }))
    .sort((a, b) => b.value - a.value)

  return {
    workspaceName: SAMPLE_WORKSPACE_NAME,
    asOf: snapshot.month.asOf,
    total: formatMoney(totalValue(snapshot), snapshot.currency),
    totalCopyValue: toCopyValue(totalValue(snapshot), snapshot.currency),
    fileName: reportFileName(snapshot),
    groups,
  }
}
