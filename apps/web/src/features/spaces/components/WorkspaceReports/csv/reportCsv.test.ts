import { faker } from '@faker-js/faker'

import { REPORT_CSV_COLUMNS, toCsv, type ReportCsvRow } from './reportCsv'

const csvRow = (overrides: Partial<ReportCsvRow> = {}): ReportCsvRow => ({
  as_of_utc: '2026-12-01T00:00:00Z',
  safe_name: faker.lorem.word(),
  safe_address: faker.finance.ethereumAddress(),
  network: 'Ethereum',
  chain_id: '1',
  type: 'token',
  protocol: '',
  asset_symbol: 'USDC',
  asset_name: 'USD Coin',
  token_address: faker.finance.ethereumAddress(),
  quantity: '1200.5',
  price: '1.00',
  value: '1200.50',
  currency: 'USD',
  status: 'ok',
  ...overrides,
})

const cellsOf = (csv: string, line: number): string[] => csv.split('\n')[line].split(',')

const cell = (csv: string, column: (typeof REPORT_CSV_COLUMNS)[number]): string =>
  cellsOf(csv, 1)[REPORT_CSV_COLUMNS.indexOf(column)]

describe('toCsv', () => {
  it('starts with the 15 columns of the statement export, in order', () => {
    const csv = toCsv([])

    expect(csv.trimEnd()).toBe(
      '"as_of_utc","safe_name","safe_address","network","chain_id","type","protocol","asset_symbol",' +
        '"asset_name","token_address","quantity","price","value","currency","status"',
    )
  })

  it('writes one line per row with every value in its column', () => {
    const row = csvRow()

    const csv = toCsv([row, csvRow()])

    expect(csv.split('\n')).toHaveLength(3)
    expect(cellsOf(csv, 1)).toEqual(REPORT_CSV_COLUMNS.map((column) => `"${row[column]}"`))
  })

  it.each(['=', '+', '-', '@', '\t', '\r', '＝', '＋', '－', '＠'])(
    'prefixes a cell that starts with %j with a quote',
    (start) => {
      const csv = toCsv([csvRow({ safe_name: `${start}HYPERLINK("https://example.com")` })])

      expect(cell(csv, 'safe_name')).toBe(`"'${start}HYPERLINK(""https://example.com"")"`)
    },
  )

  it.each([' =1+1', '  @SUM(A1)', '\u00a0+cmd'])('prefixes a formula after leading whitespace in %j', (value) => {
    const csv = toCsv([csvRow({ safe_name: value })])

    expect(cell(csv, 'safe_name')).toBe(`"'${value}"`)
  })

  it('guards every column, not only the Safe name', () => {
    const csv = toCsv([csvRow({ asset_symbol: '=1+1', asset_name: '@SUM(A1)', protocol: '+cmd', price: '=1' })])

    expect([cell(csv, 'asset_symbol'), cell(csv, 'asset_name'), cell(csv, 'protocol'), cell(csv, 'price')]).toEqual([
      `"'=1+1"`,
      `"'@SUM(A1)"`,
      `"'+cmd"`,
      `"'=1"`,
    ])
  })

  it.each(['-', '-1e5', '-1.', '+5'])('guards %j, which is not a plain number', (value) => {
    const csv = toCsv([csvRow({ quantity: value })])

    expect(cell(csv, 'quantity')).toBe(`"'${value}"`)
  })

  it('leaves text without a formula start as it is', () => {
    const csv = toCsv([csvRow({ safe_name: 'Treasury - EU' })])

    expect(cell(csv, 'safe_name')).toBe('"Treasury - EU"')
  })

  it('leaves a negative amount as a number', () => {
    const csv = toCsv([csvRow({ quantity: '-200000', value: '-200000.00' })])

    expect([cell(csv, 'quantity'), cell(csv, 'value')]).toEqual(['"-200000"', '"-200000.00"'])
  })

  it('leaves a positive and a zero amount as numbers', () => {
    const csv = toCsv([csvRow({ quantity: '0', value: '1200.50' })])

    expect([cell(csv, 'quantity'), cell(csv, 'value')]).toEqual(['"0"', '"1200.50"'])
  })

  it('doubles quotes inside a value', () => {
    const csv = toCsv([csvRow({ safe_name: 'The "main" Safe' })])

    expect(cell(csv, 'safe_name')).toBe('"The ""main"" Safe"')
  })

  it('keeps a comma inside the quoted cell', () => {
    const csv = toCsv([csvRow({ safe_name: 'Ops, EU' })])

    expect(csv.split('\n')[1]).toContain('"Ops, EU"')
  })
})
