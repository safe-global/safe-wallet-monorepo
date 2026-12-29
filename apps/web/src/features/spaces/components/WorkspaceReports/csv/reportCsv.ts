import { jsonToCSV } from 'react-papaparse'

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
  'price',
  'value',
  'currency',
  'status',
] as const

export type ReportCsvColumn = (typeof REPORT_CSV_COLUMNS)[number]
export type ReportCsvRow = Record<ReportCsvColumn, string>

// Spreadsheets run a cell as a formula from these starts, also full-width or after spaces; plain numbers stay numbers
export const FORMULA_START = /^(?!-?\d+(\.\d+)?$)(?:[\t\r]|\s*[=+\-@＝＋－＠])/

/** Writes the rows as CSV: a header with the 15 columns, every cell quoted, cells guarded against formulas. */
export const toCsv = (rows: ReportCsvRow[]): string =>
  jsonToCSV(
    { fields: [...REPORT_CSV_COLUMNS], data: rows.map((row) => REPORT_CSV_COLUMNS.map((column) => row[column])) },
    { quotes: true, escapeFormulae: FORMULA_START, newline: '\n' },
  )
