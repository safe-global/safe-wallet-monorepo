import type { ChainInfo } from '@safe-global/views/features/spaces/types'

export type ReportChangeTone = 'up' | 'down' | 'muted'

/** A finished change: "+$1,200.00" with "+2.1%", "No change" or a dash. */
export type ReportChange = { amount: string; percent?: string; tone: ReportChangeTone }

export type ReportChartPoint = {
  id: string
  label: string
  tooltipTitle: string
  value: string
  /** The dot's distance from the top of the plot, as a CSS percentage. */
  dotTop: string
  isCurrent: boolean
}

export type ReportChart = { viewBox: string; linePath: string; areaPath: string; points: ReportChartPoint[] }

export type ReportNetworkLine = {
  id: string
  network: ChainInfo
  change: ReportChange
  balance: string
  balanceCopyValue: string
  /** The Safe account's home page on this network. */
  safeHref?: string
}

export type ReportSafeLine = {
  id: string
  name: string
  /** Shortened. Shown only when `fullAddress` is missing. */
  address: string
  /** The whole address: the identicon and the Safe card need it. */
  fullAddress?: string
  /** The Safe account's home page, when it is on one network. */
  safeHref?: string
  networks: ChainInfo[]
  networkLabel: string
  change: ReportChange
  balance: string
  balanceCopyValue: string
  isUnavailable: boolean
  /** Some of its networks could not be read, so the balance misses them. */
  isPartial: boolean
  /** It left the Workspace after the period before. */
  isRemoved: boolean
  /** One line per network. Empty when the Safe account is on one network and does not expand. */
  networkLines: ReportNetworkLine[]
}

export type ReportAssetLine = {
  id: string
  symbol: string
  /** Set when another asset line has the same symbol. */
  network?: string
  kind: string
  logoUri?: string | null
  quantity: string
  quantityChange: ReportChange
  balance: string
  balanceCopyValue: string
}

export type ReportRow = {
  id: string
  label: string
  safeAccounts: string
  currency: string
  /** A past month end: its currency is locked. */
  isCurrencyLocked: boolean
  change: ReportChange
  total: string
  totalCopyValue: string
  bySafeAccount: ReportSafeLine[]
  byAsset: ReportAssetLine[]
}

export type BreakdownView = 'safeAccount' | 'asset'

export type StatementLine = {
  id: string
  asset: string
  protocol?: string
  network: string
  quantity: string
  price: string
  balance: string
}

export type StatementGroup = {
  id: string
  name: string
  address: string
  subtotal: string
  isUnavailable: boolean
  lines: StatementLine[]
}

export type BalanceStatement = {
  workspaceName: string
  asOf: string
  total: string
  totalCopyValue: string
  fileName: string
  groups: StatementGroup[]
}

/** How many Safe accounts Now could not read, or `unknown` while that is still loading. */
export type UnreadSafeAccounts = { count: number; total: number } | 'unknown'

export type ReportsError = 'failed' | 'rateLimited'
