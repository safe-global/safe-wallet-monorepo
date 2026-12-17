import { format, parse } from 'date-fns'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import type {
  AssetBreakdownDto,
  ReportDto,
  ReportSummaryDto,
  SafeBreakdownDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { ChainInfo } from '@safe-global/views/features/spaces/types'
import type {
  ReportAssetLine,
  ReportChange,
  ReportNetworkLine,
  ReportRow,
  ReportSafeLine,
} from '@safe-global/views/features/spaces/components/Reports/types'
import {
  monthEndLabel,
  networkCountLabel,
  NO_CHANGE as NO_CHANGE_LABEL,
  NOW_LABEL,
  positionKind,
  TOKEN_KIND,
} from '@safe-global/views/features/spaces/components/Reports/copy'
import { capitalize, shortenAddress } from '@safe-global/utils/utils/formatters'
import { toChainInfos } from '../../utils'
import {
  addDecimals,
  decimalSign,
  EMPTY,
  formatChangePercent,
  formatMoney,
  formatQuantity,
  formatSignedMoney,
} from './money'
import { groupByAddress, safeKey, subtotalOf } from './safeGroups'

export const NOW = 'now'

const NOT_COMPARABLE: ReportChange = { amount: EMPTY, tone: 'muted' }
const NO_CHANGE: ReportChange = { amount: NO_CHANGE_LABEL, tone: 'muted' }

/** A change and its percent, "—" when the periods do not compare. */
export const toChange = (
  change: string | null,
  current: string | null,
  formatAmount: (value: string) => string,
): ReportChange => {
  const sign = change === null ? null : decimalSign(change)
  if (change === null || sign === null) {
    return NOT_COMPARABLE
  }
  if (sign === 0) {
    return NO_CHANGE
  }
  const percent = current === null ? undefined : formatChangePercent(change, current)
  return { amount: formatAmount(change), percent, tone: sign > 0 ? 'up' : 'down' }
}

const toMoneyChange = (change: string | null, current: string | null, currency: string): ReportChange =>
  toChange(change, current, (value) => formatSignedMoney(value, currency))

const monthOf = (period: string): Date => parse(period, 'yyyy-MM', new Date())

export const periodLabel = (period: string): string =>
  period === NOW ? NOW_LABEL : monthEndLabel(format(monthOf(period), 'MMMM yyyy'))

export const periodShortLabel = (period: string): string =>
  period === NOW ? NOW_LABEL : format(monthOf(period), 'MMM')

export const moneyOrDash = (value: string | null, currency: string): string =>
  value === null ? EMPTY : formatMoney(value, currency)

/** A row of the reports table, without its breakdown until the period is opened. */
export const toReportRow = (summary: ReportSummaryDto): ReportRow => ({
  id: summary.period,
  label: periodLabel(summary.period),
  safeAccounts: String(summary.safeCount),
  currency: summary.fiatCode,
  isCurrencyLocked: summary.period !== NOW,
  change: toMoneyChange(summary.change, summary.total, summary.fiatCode),
  total: moneyOrDash(summary.total, summary.fiatCode),
  totalCopyValue: summary.total ?? '',
  bySafeAccount: [],
  byAsset: [],
})

const toNetworkLine = (
  lineId: string,
  entry: SafeBreakdownDto,
  network: ChainInfo,
  currency: string,
): ReportNetworkLine => ({
  id: `${lineId}|${entry.chainId}`,
  network,
  change: toMoneyChange(entry.change, entry.total, currency),
  balance: moneyOrDash(entry.total, currency),
  balanceCopyValue: entry.total ?? '',
})

const sumOrNull = (values: Array<string | null>): string | null =>
  values.every((value): value is string => value !== null) ? addDecimals(values) : null

const toSafeLine = (rowId: string, entries: SafeBreakdownDto[], configs: Chain[], currency: string): ReportSafeLine => {
  const [first] = entries
  const id = `${rowId}|${safeKey(first.address)}`
  const networks = toChainInfos(
    entries.map((entry) => entry.chainId),
    configs,
  )
  const { total, isUnavailable, isPartial } = subtotalOf(entries)
  const change = isUnavailable || isPartial ? null : sumOrNull(entries.map((entry) => entry.change))

  return {
    id,
    name: first.name ?? shortenAddress(first.address),
    address: shortenAddress(first.address),
    networks,
    networkLabel: networks.length === 1 ? networks[0].chainName : networkCountLabel(networks.length),
    change: toMoneyChange(change, total, currency),
    balance: moneyOrDash(total, currency),
    balanceCopyValue: total ?? '',
    isUnavailable,
    isPartial,
    isRemoved: entries.every((entry) => entry.status === 'removed'),
    networkLines:
      entries.length > 1 && !isUnavailable
        ? entries.map((entry, index) => toNetworkLine(id, entry, networks[index], currency))
        : [],
  }
}

/** One line per Safe account; a Safe account on several networks gets a line per network. */
export const toSafeLines = (
  rowId: string,
  bySafe: SafeBreakdownDto[],
  configs: Chain[],
  currency: string,
): ReportSafeLine[] => groupByAddress(bySafe).map((entries) => toSafeLine(rowId, entries, configs, currency))

const assetKind = (asset: AssetBreakdownDto): string => {
  if (asset.type === 'wallet') {
    return TOKEN_KIND
  }
  return asset.protocol ? positionKind(asset.protocol) : capitalize(asset.type)
}

const symbolCounts = (byAsset: AssetBreakdownDto[]): Map<string, number> => {
  const counts = new Map<string, number>()
  for (const asset of new Map(byAsset.map((entry) => [entry.assetId, entry])).values()) {
    counts.set(asset.symbol, (counts.get(asset.symbol) ?? 0) + 1)
  }
  return counts
}

const networkNames = (chainIds: string[], configs: Chain[]): string =>
  toChainInfos(chainIds, configs)
    .map((chain) => chain.chainName)
    .join(', ')

/** A line per asset; assets that share a symbol but not an assetId also show their networks. */
export const toAssetLines = (byAsset: AssetBreakdownDto[], configs: Chain[], currency: string): ReportAssetLine[] => {
  const counts = symbolCounts(byAsset)
  return byAsset.map((asset) => ({
    id: `${asset.assetId}|${asset.type}|${asset.protocol ?? ''}`,
    symbol: asset.symbol,
    network: (counts.get(asset.symbol) ?? 0) > 1 ? networkNames(asset.chainIds, configs) : undefined,
    kind: assetKind(asset),
    quantity: formatQuantity(asset.quantity),
    quantityChange: toChange(
      asset.quantityChange,
      asset.quantity,
      (value) => `${formatQuantity(value, true)} ${asset.symbol}`,
    ),
    balance: moneyOrDash(asset.value, currency),
    balanceCopyValue: asset.value ?? '',
  }))
}

/** The row of an opened period, with its breakdown by Safe account and by asset. */
export const withBreakdown = (row: ReportRow, report: ReportDto, configs: Chain[]): ReportRow => ({
  ...row,
  bySafeAccount: toSafeLines(row.id, report.bySafe, configs, report.fiatCode),
  byAsset: toAssetLines(report.byAsset, configs, report.fiatCode),
})
