import { faker } from '@faker-js/faker'
import {
  spaceReportAssetBuilder,
  spaceReportBuilder,
  spaceReportSafeBuilder,
  unavailableSpaceReportSafeBuilder,
} from '@/tests/builders/spaceReport'
import { REPORT_CSV_COLUMNS, reportCsvFileName, toReportCsv, toReportCsvRows, type ReportLabels } from '../reportCsv'

const labels: ReportLabels = {
  safeName: (safe) => safe.name ?? '',
  networkName: (chainId) => `Network ${chainId}`,
}

const parseLine = (line: string): string[] => line.slice(1, -1).split('","')

describe('reportCsv', () => {
  it('writes the header and one row per asset of a Safe account', () => {
    const safe = spaceReportSafeBuilder()
      .with({ assets: [spaceReportAssetBuilder().build(), spaceReportAssetBuilder().build()] })
      .build()
    const report = spaceReportBuilder()
      .with({ safes: [safe] })
      .build()

    const [header, ...lines] = toReportCsv(report, labels).split('\n')

    expect(parseLine(header)).toEqual([...REPORT_CSV_COLUMNS])
    expect(lines).toHaveLength(2)
  })

  it('fills the asset columns from the report', () => {
    const asset = spaceReportAssetBuilder()
      .with({ kind: 'position', protocol: faker.company.name(), balance: '1500000', decimals: 6 })
      .build()
    const safe = spaceReportSafeBuilder()
      .with({ assets: [asset] })
      .build()
    const report = spaceReportBuilder()
      .with({ safes: [safe] })
      .build()

    const [row] = toReportCsvRows(report, labels)

    expect(row).toEqual({
      as_of_utc: report.generatedAt,
      safe_name: safe.name,
      safe_address: safe.address,
      network: `Network ${safe.chainId}`,
      chain_id: safe.chainId,
      type: 'position',
      protocol: asset.protocol,
      asset_symbol: asset.symbol,
      asset_name: asset.name,
      token_address: asset.tokenAddress,
      quantity: '1.5',
      currency: report.currency,
      price: asset.price,
      value: asset.value,
      status: 'ok',
    })
  })

  it('leaves the token address, price and value empty for an unpriced native token', () => {
    const asset = spaceReportAssetBuilder().with({ tokenAddress: null, price: null, value: null }).build()
    const report = spaceReportBuilder()
      .with({
        safes: [
          spaceReportSafeBuilder()
            .with({ assets: [asset] })
            .build(),
        ],
      })
      .build()

    const [row] = toReportCsvRows(report, labels)

    expect(row).toMatchObject({ token_address: '', price: '', value: '' })
  })

  it('writes one row with status unavailable for a Safe account that could not be read', () => {
    const safe = unavailableSpaceReportSafeBuilder().build()
    const report = spaceReportBuilder()
      .with({ safes: [safe] })
      .build()

    const rows = toReportCsvRows(report, labels)

    expect(rows).toEqual([
      expect.objectContaining({ safe_address: safe.address, asset_symbol: '', value: '', status: 'unavailable' }),
    ])
  })

  it('writes a zero row for a Safe account that holds nothing', () => {
    const report = spaceReportBuilder()
      .with({ safes: [spaceReportSafeBuilder().with({ assets: [] }).build()] })
      .build()

    const rows = toReportCsvRows(report, labels)

    expect(rows).toEqual([expect.objectContaining({ quantity: '0', value: '0', status: 'ok' })])
  })

  it.each(['=HYPERLINK("x")', '+1', '-1', '@sum', '\tcmd'])(
    'stops %j in a Safe name from running as a formula',
    (name) => {
      const report = spaceReportBuilder()
        .with({ safes: [spaceReportSafeBuilder().with({ name }).build()] })
        .build()

      const csv = toReportCsv(report, labels)

      expect(csv).toContain(`"'${name.replace(/"/g, '""')}"`)
    },
  )

  it('keeps a negative value numeric', () => {
    const asset = spaceReportAssetBuilder().with({ value: '-250.5' }).build()
    const report = spaceReportBuilder()
      .with({
        safes: [
          spaceReportSafeBuilder()
            .with({ assets: [asset] })
            .build(),
        ],
      })
      .build()

    const csv = toReportCsv(report, labels)

    expect(csv).toContain('"-250.5"')
    expect(csv).not.toContain(`"'-250.5"`)
  })

  it('names the file after the Workspace and the UTC date of the report', () => {
    expect(reportCsvFileName('Acme Treasury!', '2026-12-01T23:30:00.000-02:00')).toBe(
      'safe-balances_acme-treasury_2026-12-02.csv',
    )
  })

  it('falls back to a generic slug when the Workspace name has no letters or digits', () => {
    expect(reportCsvFileName('🚀', '2026-12-01T09:30:00.000Z')).toBe('safe-balances_workspace_2026-12-01.csv')
  })
})
