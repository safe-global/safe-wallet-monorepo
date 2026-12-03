import { toCsv, toCsvRows, REPORT_CSV_COLUMNS } from './reportCsv'
import {
  buildSnapshot,
  currencyAt,
  findCurrency,
  groupTotals,
  isComparable,
  reportPoints,
  safeKey,
  totalValue,
} from './reportSnapshots'
import { formatQuantityChange, toBalanceStatement, toCopyValue, toReportChart, toReportRows } from './reportView'
import {
  SAMPLE_CURRENCY_HISTORY,
  SAMPLE_MIXED_CURRENCY_HISTORY,
  SAMPLE_SAFES,
  SAMPLE_TODAY,
  SAMPLE_UNREADABLE_SAFE,
  type SampleSafe,
} from './sampleData'

const USD = findCurrency('USD')
const EUR = findCurrency('EUR')
const JPY = findCurrency('JPY')
const BTC = findCurrency('BTC')

const points = reportPoints(SAMPLE_TODAY, 6)
const snapshotsIn = (history = SAMPLE_CURRENCY_HISTORY) =>
  points.map((point) => buildSnapshot(point, SAMPLE_SAFES, currencyAt(point, history)))
const snapshots = snapshotsIn()
const [now, november] = snapshots
const unreadNow = buildSnapshot(points[0], SAMPLE_SAFES, USD, [SAMPLE_UNREADABLE_SAFE])
const rowsByLabel = (rows: ReturnType<typeof toReportRows>) => new Map(rows.map((row) => [row.label, row]))
const parseMoney = (text: string): number => Number(text.replace(/[^\d.−-]/g, '').replace('−', '-'))

describe('report points', () => {
  it('lists Now and then the last 6 month ends, newest first', () => {
    expect(points.map((point) => point.label)).toEqual([
      'Now',
      'End of November 2026',
      'End of October 2026',
      'End of September 2026',
      'End of August 2026',
      'End of July 2026',
      'End of June 2026',
    ])
    expect(points[1].asOf).toBe('End of November 2026. Prices at 00:00 UTC on 1 December 2026.')
  })

  it('lists only Now on day one', () => {
    expect(reportPoints(SAMPLE_TODAY, 0).map((point) => point.id)).toEqual(['now'])
  })

  it('keeps each month end in the currency in force when it was captured', () => {
    const codes = points.map((point) => currencyAt(point, SAMPLE_MIXED_CURRENCY_HISTORY).code)

    expect(codes).toEqual(['EUR', 'EUR', 'EUR', 'USD', 'USD', 'USD', 'USD'])
  })
})

describe('change across currencies', () => {
  const rows = rowsByLabel(toReportRows(snapshotsIn(SAMPLE_MIXED_CURRENCY_HISTORY)))

  it('shows a dash where the currency changed between two rows', () => {
    expect(rows.get('End of October 2026')?.change.amount).toBe('—')
  })

  it('compares rows in the same currency', () => {
    expect(rows.get('End of November 2026')?.change.amount).toMatch(/^[+−]€/)
    expect(rows.get('End of September 2026')?.change.amount).toMatch(/^[+−]\$/)
  })

  it('locks the currency of past month ends only', () => {
    expect(rows.get('Now')?.lockedCurrencyHint).toBeUndefined()
    expect(rows.get('End of June 2026')?.lockedCurrencyHint).toContain('captured in USD')
  })

  it('does not compare a date on which a Safe account was unread', () => {
    expect(isComparable(now, november)).toBe(true)
    expect(isComparable(unreadNow, november)).toBe(false)
    expect(isComparable(now, undefined)).toBe(false)
  })
})

describe('report rows', () => {
  it('colours the change by direction and shows a dash on the oldest row', () => {
    const rows = toReportRows(snapshots)

    expect(rows[0].change.tone).toMatch(/^(up|down)$/)
    expect(rows[0].change.percent).toMatch(/^[+−]\d+\.\d%$/)
    expect(rows.at(-1)?.change).toEqual({ amount: '—', tone: 'muted' })
  })

  it('shows Unavailable, a dash and the read count when a Safe account is unread', () => {
    const [row] = toReportRows([unreadNow, november])
    const line = row.bySafeAccount.find((safe) => safe.name === SAMPLE_UNREADABLE_SAFE)

    expect(row.change.amount).toBe('—')
    expect(row.safeAccounts).toBe(`${SAMPLE_SAFES.length - 1} of ${SAMPLE_SAFES.length}`)
    expect(line?.isUnavailable).toBe(true)
    expect(line?.change.amount).toBe('—')
    expect(line?.networkLines).toEqual([])
  })

  it('shows "No change" for a Safe account whose balance did not move', () => {
    const [row] = toReportRows([now, november])

    expect(row.bySafeAccount.find((line) => line.name === 'Cold reserve')?.change.amount).not.toBe('—')
    expect(row.bySafeAccount.find((line) => line.name === 'Legacy 2023')?.change.amount).toBe('No change')
  })
})

describe('network breakdown', () => {
  const [row] = toReportRows([now, november])

  it.each(row.bySafeAccount.filter((line) => line.networkLines.length > 0).map((line) => [line.name, line]))(
    'sums the networks of %s to its balance',
    (_, line) => {
      const sum = line.networkLines.reduce((total, network) => total + Number(network.balanceCopyValue), 0)

      expect(sum).toBeCloseTo(Number(line.balanceCopyValue), 2)
    },
  )

  it('expands only a Safe account on more than one network', () => {
    const treasury = row.bySafeAccount.find((line) => line.name === 'Treasury main')
    const payroll = row.bySafeAccount.find((line) => line.name === 'Payroll')

    expect(treasury?.networkLabel).toBe('2 networks')
    expect(treasury?.networkLines.map((network) => network.network.chainName)).toEqual(['Ethereum', 'Arbitrum'])
    expect(payroll?.networkLabel).toBe('Base')
    expect(payroll?.networkLines).toEqual([])
  })

  it('sums the Safe account balances to the total', () => {
    const sum = row.bySafeAccount.reduce((total, line) => total + Number(line.balanceCopyValue), 0)

    expect(sum).toBeCloseTo(Number(row.totalCopyValue), 1)
    expect(groupTotals(now.holdings, safeKey).reduce((total, group) => total + group.value, 0)).toBeCloseTo(
      totalValue(now),
      2,
    )
  })
})

describe('asset breakdown', () => {
  it('shows the quantity change of each asset', () => {
    const [row] = toReportRows([now, november])
    const dai = row.byAsset.find((line) => line.symbol === 'DAI')

    expect(row.byAsset.find((line) => line.kind === 'Aave V3 position')).toBeDefined()
    expect(dai?.quantityChange.amount).toMatch(/^([+−][\d,.]+ DAI|No change)$/)
  })

  it.each([
    [0, 'No change'],
    [1.5, '+1.5 ETH'],
    [-0.25, '−0.25 ETH'],
    [undefined, '—'],
  ])('writes a quantity change of %s as %s', (delta, expected) => {
    expect(formatQuantityChange(delta, 'ETH').amount).toBe(expected)
  })
})

describe('copy value', () => {
  it.each([
    [18558546.5, USD, '18558546.50'],
    [1234.567, EUR, '1234.57'],
    [1234.567, JPY, '1235'],
    [1.23456789, BTC, '1.2346'],
    [-200000, USD, '-200000.00'],
  ])('copies %d in %s as %s', (value, currency, expected) => {
    expect(toCopyValue(value, currency)).toBe(expected)
  })
})

describe('chart', () => {
  it('plots oldest first, one point per date, with Now as the current point', () => {
    const chart = toReportChart(snapshots, snapshots)

    expect(chart.points.map((point) => point.label)).toEqual(['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Now'])
    expect(chart.points.at(-1)?.isCurrent).toBe(true)
    expect(chart.viewBox).toBe('0 0 700 84')
  })

  it('shows each point in its own currency', () => {
    const chart = toReportChart(snapshotsIn(SAMPLE_MIXED_CURRENCY_HISTORY), snapshots)

    expect(chart.points[0].value).toMatch(/^\$/)
    expect(chart.points.at(-1)?.value).toMatch(/^€/)
  })
})

describe('balance statement', () => {
  it('lists every Safe account by subtotal with a matching total', () => {
    const statement = toBalanceStatement(november)
    const subtotals = statement.groups.map((group) => parseMoney(group.subtotal))

    expect(statement.groups).toHaveLength(SAMPLE_SAFES.length)
    expect(subtotals).toEqual([...subtotals].sort((a, b) => b - a))
    expect(statement.fileName).toBe('safe-balances_acme-treasury_2026-11-30.csv')
    expect(statement.asOf).toBe('End of November 2026. Prices at 00:00 UTC on 1 December 2026.')
  })
})

describe('CSV', () => {
  it('writes one row per asset, a row for an empty network, and the currency', () => {
    const rows = toCsvRows(november)
    const assets = SAMPLE_SAFES.flatMap((safe) => safe.chains.flatMap((chain) => chain.assets)).length

    expect(rows).toHaveLength(assets + 1)
    expect(rows.find((row) => row.safe_name === 'Legacy 2023')).toMatchObject({ quantity: '0', value: '0.00' })
    expect(new Set(rows.map((row) => row.currency))).toEqual(new Set(['USD']))
    expect(toCsv(november).split('\n')[0]).toBe(REPORT_CSV_COLUMNS.map((column) => `"${column}"`).join(','))
  })

  it('marks an unread Safe account as unavailable without values', () => {
    const rows = toCsvRows(unreadNow).filter((row) => row.safe_name === SAMPLE_UNREADABLE_SAFE)

    expect(rows.map((row) => row.status)).toEqual(['unavailable', 'unavailable'])
    expect(rows.every((row) => row.value === '')).toBe(true)
  })

  it('guards a Safe name that would run as a spreadsheet formula', () => {
    const risky: SampleSafe = { ...SAMPLE_SAFES[0], name: '=HYPERLINK("x")' }
    const csv = toCsv(buildSnapshot(points[0], [risky], USD))

    expect(csv).toContain(`"'=HYPERLINK(""x"")"`)
  })
})
