import type { SpaceReport, SpaceReportAsset, SpaceReportSafe } from '@safe-global/store/gateway/spaceReports'
import { safeFormatUnits, shortenAddress } from '@safe-global/utils/utils/formatters'

export const REPORT_CSV_COLUMNS = [
  'as_of_utc',
  'safe_name',
  'safe_address',
  'network',
  'chain_id',
  'type',
  'protocol',
  'asset_symbol',
  'asset_name',
  'token_address',
  'quantity',
  'currency',
  'price',
  'value',
  'status',
] as const

type CsvColumn = (typeof REPORT_CSV_COLUMNS)[number]
export type ReportCsvRow = Record<CsvColumn, string>

export type ReportCsvNames = {
  /** The local address book's name for a Safe account, or an empty string */
  getSafeName: (address: string, chainId: string) => string
  getNetworkName: (chainId: string) => string | undefined
}

const NUMERIC_COLUMNS: ReadonlySet<CsvColumn> = new Set(['chain_id', 'quantity', 'price', 'value'])
const FORMULA_START = /^[=+\-@\t\r]/
const NO_ASSET = { type: '', protocol: '', asset_symbol: '', asset_name: '', token_address: '', price: '' }

// A spreadsheet runs a text cell that starts with = + - @ as a formula; Safe names are user input.
const toCell = (column: CsvColumn, value: string): string => {
  const guarded = !NUMERIC_COLUMNS.has(column) && FORMULA_START.test(value) ? `'${value}` : value
  return `"${guarded.replace(/"/g, '""')}"`
}

const toAssetType = (asset: SpaceReportAsset): string =>
  asset.kind === 'position' ? (asset.positionType ?? 'position') : 'token'

const toAssetRow = (asset: SpaceReportAsset) => ({
  type: toAssetType(asset),
  protocol: asset.protocol ?? '',
  asset_symbol: asset.symbol,
  asset_name: asset.name,
  token_address: asset.tokenAddress ?? '',
  quantity: safeFormatUnits(asset.balance, asset.decimals),
  price: asset.price ?? '',
  value: asset.value ?? '',
})

const toSafeRows = (report: SpaceReport, safe: SpaceReportSafe, names: ReportCsvNames): ReportCsvRow[] => {
  const base = {
    as_of_utc: report.generatedAt,
    safe_name: safe.name || names.getSafeName(safe.address, safe.chainId) || shortenAddress(safe.address),
    safe_address: safe.address,
    network: names.getNetworkName(safe.chainId) ?? safe.chainId,
    chain_id: safe.chainId,
    currency: report.currency,
  }
  if (safe.status === 'unavailable') {
    return [{ ...base, ...NO_ASSET, quantity: '', value: '', status: 'unavailable' }]
  }
  if (safe.assets.length === 0) {
    return [{ ...base, ...NO_ASSET, quantity: '0', value: safe.total ?? '0', status: 'ok' }]
  }
  return safe.assets.map((asset) => ({ ...base, ...toAssetRow(asset), status: 'ok' }))
}

/** One row per Safe account, network and asset; a Safe account that could not be read gets one unavailable row */
export const toReportCsvRows = (report: SpaceReport, names: ReportCsvNames): ReportCsvRow[] =>
  report.safes.flatMap((safe) => toSafeRows(report, safe, names))

export const toReportCsv = (report: SpaceReport, names: ReportCsvNames): string =>
  [
    REPORT_CSV_COLUMNS.map((column) => `"${column}"`).join(','),
    ...toReportCsvRows(report, names).map((row) =>
      REPORT_CSV_COLUMNS.map((column) => toCell(column, row[column])).join(','),
    ),
  ].join('\n')

const toSlug = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

export const reportFileName = (workspaceName: string | undefined, generatedAt: string): string =>
  `safe-balances_${toSlug(workspaceName ?? '') || 'workspace'}_${generatedAt.slice(0, 10)}.csv`
