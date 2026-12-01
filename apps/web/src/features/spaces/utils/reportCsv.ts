import type { SpaceReport, SpaceReportSafe } from '@safe-global/store/gateway/spaceReports'
import { safeFormatUnits } from '@safe-global/utils/utils/formatters'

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

export type ReportLabels = {
  safeName: (safe: SpaceReportSafe) => string
  networkName: (chainId: string) => string
}

const NUMERIC_COLUMNS: ReadonlySet<CsvColumn> = new Set(['chain_id', 'quantity', 'price', 'value'])
const FORMULA_START = /^[=+\-@\t\r]/

// A spreadsheet runs a text cell that starts with = + - @ as a formula; Safe names are user input.
const toCell = (column: CsvColumn, value: string): string => {
  const guarded = !NUMERIC_COLUMNS.has(column) && FORMULA_START.test(value) ? `'${value}` : value
  return `"${guarded.replace(/"/g, '""')}"`
}

const NO_ASSET = {
  type: '',
  protocol: '',
  asset_symbol: '',
  asset_name: '',
  token_address: '',
  quantity: '',
  price: '',
  value: '',
}

/** One row per Safe account, network and asset; a Safe account with nothing to list still gets a row. */
export const toReportCsvRows = (report: SpaceReport, labels: ReportLabels): ReportCsvRow[] =>
  report.safes.flatMap((safe): ReportCsvRow[] => {
    const base = {
      as_of_utc: report.generatedAt,
      safe_name: labels.safeName(safe),
      safe_address: safe.address,
      network: labels.networkName(safe.chainId),
      chain_id: safe.chainId,
      currency: report.currency,
    }
    if (safe.status === 'unavailable') return [{ ...base, ...NO_ASSET, status: 'unavailable' }]
    if (safe.assets.length === 0) return [{ ...base, ...NO_ASSET, quantity: '0', value: '0', status: 'ok' }]
    return safe.assets.map((asset) => ({
      ...base,
      type: asset.kind,
      protocol: asset.protocol ?? '',
      asset_symbol: asset.symbol,
      asset_name: asset.name,
      token_address: asset.tokenAddress ?? '',
      quantity: safeFormatUnits(asset.balance, asset.decimals),
      price: asset.price ?? '',
      value: asset.value ?? '',
      status: 'ok',
    }))
  })

export const toReportCsv = (report: SpaceReport, labels: ReportLabels): string =>
  [
    REPORT_CSV_COLUMNS.map((column) => `"${column}"`).join(','),
    ...toReportCsvRows(report, labels).map((row) =>
      REPORT_CSV_COLUMNS.map((column) => toCell(column, row[column])).join(','),
    ),
  ].join('\n')

const toSlug = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'workspace'

export const reportCsvFileName = (workspaceName: string, generatedAt: string): string =>
  `safe-balances_${toSlug(workspaceName)}_${new Date(generatedAt).toISOString().slice(0, 10)}.csv`
