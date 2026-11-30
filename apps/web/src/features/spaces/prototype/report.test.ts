import { toCsv, toCsvRows, REPORT_CSV_COLUMNS } from './reportCsv'
import { buildSnapshot, groupTotals, isComparable, safeKey, totalValue } from './reportSnapshots'
import { toBalanceStatement, toCopyValue, toReportBars, toReportRows } from './reportView'
import {
  SAMPLE_CURRENCIES,
  SAMPLE_MONTHS,
  SAMPLE_SAFES,
  SAMPLE_UNREADABLE_SAFE,
  type SampleCurrency,
  type SampleSafe,
} from './sampleData'

const currencyOf = (code: string): SampleCurrency => SAMPLE_CURRENCIES.find((currency) => currency.code === code)!
const USD = currencyOf('USD')
const EUR = currencyOf('EUR')
const JPY = currencyOf('JPY')
const BTC = currencyOf('BTC')

const snapshots = SAMPLE_MONTHS.map((month) => buildSnapshot(month, SAMPLE_SAFES, USD))
const [now, november] = snapshots
const unreadNow = buildSnapshot(SAMPLE_MONTHS[0], SAMPLE_SAFES, USD, SAMPLE_UNREADABLE_SAFE)

describe('report snapshots', () => {
  it('sums the total from the Safe account subtotals', () => {
    const subtotals = groupTotals(now, safeKey).reduce((sum, group) => sum + group.value, 0)

    expect(totalValue(now)).toBeCloseTo(subtotals, 2)
  })

  it('leaves an unread Safe account out of the total', () => {
    const unread = groupTotals(now, safeKey).find((group) => group.holding.safeName === SAMPLE_UNREADABLE_SAFE)

    expect(totalValue(unreadNow)).toBeCloseTo(totalValue(now) - (unread?.value ?? 0), 2)
  })

  it('does not compare a date on which a Safe account was unread', () => {
    expect(isComparable(now, november)).toBe(true)
    expect(isComparable(unreadNow, november)).toBe(false)
    expect(isComparable(now, undefined)).toBe(false)
  })
})

describe('report view', () => {
  it('shows the change against the older row, and none on the oldest row', () => {
    const rows = toReportRows(snapshots)

    expect(rows[0].change).toMatch(/^[+−]\$/)
    expect(rows[0].changePercent).toMatch(/^[+−]\d+\.\d%$/)
    expect(rows.at(-1)?.change).toBe('—')
  })

  it('shows no change and the read count when a Safe account is unread', () => {
    const [row] = toReportRows([unreadNow, november])

    expect(row.change).toBe('—')
    expect(row.safeAccounts).toBe(`${SAMPLE_SAFES.length - 1} of ${SAMPLE_SAFES.length}`)
    expect(row.bySafeAccount.find((line) => line.name === SAMPLE_UNREADABLE_SAFE)?.isUnavailable).toBe(true)
  })

  it('draws the bars oldest first and marks the current one', () => {
    const bars = toReportBars(snapshots)

    expect(bars.map((bar) => bar.label)).toEqual(['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Now'])
    expect(bars.filter((bar) => bar.isCurrent).map((bar) => bar.id)).toEqual(['now'])
  })

  it('lists every Safe account in the statement, largest first', () => {
    const statement = toBalanceStatement(now)

    expect(statement.groups).toHaveLength(SAMPLE_SAFES.length)
    expect(statement.groups[0].name).toBe('Cold reserve')
    expect(statement.fileName).toBe('safe-balances_acme-treasury_2026-12-15.csv')
  })
})

describe('report currency', () => {
  it('converts every value with the rate of its own month end', () => {
    const [nowEur, novemberEur] = SAMPLE_MONTHS.map((month) => buildSnapshot(month, SAMPLE_SAFES, EUR))

    expect(totalValue(nowEur) / totalValue(now)).not.toBeCloseTo(totalValue(novemberEur) / totalValue(november), 4)
  })

  it('formats the row total and its copy value in the selected currency', () => {
    const [row] = toReportRows(SAMPLE_MONTHS.map((month) => buildSnapshot(month, SAMPLE_SAFES, EUR)))

    expect(row.total).toMatch(/^€[\d,]+\.\d{2}$/)
    expect(row.totalCopyValue).toMatch(/^\d+\.\d{2}$/)
  })

  it.each([
    [USD, '1234.50'],
    [JPY, '1235'],
    [BTC, '1234.5000'],
  ])('copies %o as a plain number with its own decimals', (currency, copied) => {
    expect(toCopyValue(1234.5, currency)).toBe(copied)
  })

  it('writes the selected currency code on every CSV row', () => {
    const rows = toCsvRows(buildSnapshot(SAMPLE_MONTHS[0], SAMPLE_SAFES, EUR))

    expect(new Set(rows.map((row) => row.currency))).toEqual(new Set(['EUR']))
  })
})

describe('report CSV', () => {
  it('writes the 15 columns and one row per Safe account, network and asset', () => {
    const [header, ...lines] = toCsv(now).split('\n')

    expect(header.split(',')).toHaveLength(REPORT_CSV_COLUMNS.length)
    expect(REPORT_CSV_COLUMNS).toHaveLength(15)
    expect(lines).toHaveLength(toCsvRows(now).length)
    expect(toCsvRows(now).filter((row) => row.safe_name === 'Legacy 2023')).toEqual([
      expect.objectContaining({ quantity: '0', currency: 'USD', value: '0.00', status: 'ok' }),
    ])
  })

  it('marks an unread Safe account as unavailable on each of its networks', () => {
    const rows = toCsvRows(unreadNow).filter((row) => row.safe_name === SAMPLE_UNREADABLE_SAFE)

    expect(rows.map((row) => row.status)).toEqual(['unavailable', 'unavailable'])
    expect(rows.every((row) => row.value === '')).toBe(true)
  })

  it.each(['=HYPERLINK("x")', '+1', '-1', '@sum'])('stops %s in a Safe name from running as a formula', (name) => {
    const safe: SampleSafe = { ...SAMPLE_SAFES[0], name }

    const csv = toCsv(buildSnapshot(SAMPLE_MONTHS[0], [safe], USD))

    expect(csv).toContain(`"'${name.replace(/"/g, '""')}"`)
  })

  it('keeps a negative quantity numeric', () => {
    expect(toCsvRows(now).some((row) => row.quantity.startsWith('-'))).toBe(true)
    expect(toCsv(now)).not.toContain(`"'-`)
  })
})
