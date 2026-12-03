import type { Snapshot } from './reportSnapshots'
import { toCopyValue } from './reportView'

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
type CsvRow = Record<CsvColumn, string>

const NUMERIC_COLUMNS: ReadonlySet<CsvColumn> = new Set(['chain_id', 'quantity', 'price', 'value'])
const FORMULA_START = /^[=+\-@\t\r]/

// A spreadsheet runs a text cell that starts with = + - @ as a formula; Safe names are user input.
const toCell = (column: CsvColumn, value: string): string => {
  const guarded = !NUMERIC_COLUMNS.has(column) && FORMULA_START.test(value) ? `'${value}` : value
  return `"${guarded.replace(/"/g, '""')}"`
}

/** One row per Safe account, network and asset. A Safe account with nothing to list still gets a row. */
export const toCsvRows = (snapshot: Snapshot): CsvRow[] =>
  snapshot.safes.flatMap((safe) =>
    safe.chains.flatMap((chain): CsvRow[] => {
      const base = {
        as_of_utc: snapshot.point.asOfIso,
        safe_name: safe.name,
        safe_address: safe.address,
        network: chain.name,
        chain_id: String(chain.chainId),
        currency: snapshot.currency.code,
      }
      const empty = { type: '', protocol: '', asset_symbol: '', asset_name: '', token_address: '', price: '' }
      if (snapshot.unreadAddresses.includes(safe.address)) {
        return [{ ...base, ...empty, quantity: '', value: '', status: 'unavailable' }]
      }
      const holdings = snapshot.holdings.filter(
        (holding) => holding.safeAddress === safe.address && holding.chainId === chain.chainId,
      )
      if (holdings.length === 0)
        return [{ ...base, ...empty, quantity: '0', value: toCopyValue(0, snapshot.currency), status: 'ok' }]
      return holdings.map((holding) => ({
        ...base,
        type: holding.type,
        protocol: holding.protocol,
        asset_symbol: holding.symbol,
        asset_name: holding.name,
        token_address: holding.tokenAddress,
        quantity: String(Number(holding.quantity.toFixed(4))),
        price: toCopyValue(holding.price, snapshot.currency),
        value: toCopyValue(holding.value, snapshot.currency),
        status: 'ok',
      }))
    }),
  )

export const toCsv = (snapshot: Snapshot): string =>
  [
    REPORT_CSV_COLUMNS.map((column) => `"${column}"`).join(','),
    ...toCsvRows(snapshot).map((row) => REPORT_CSV_COLUMNS.map((column) => toCell(column, row[column])).join(',')),
  ].join('\n')
