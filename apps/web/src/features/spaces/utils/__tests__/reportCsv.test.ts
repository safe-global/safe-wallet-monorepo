import { faker } from '@faker-js/faker'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import {
  spaceReportAssetBuilder,
  spaceReportBuilder,
  spaceReportSafeBuilder,
  unavailableSpaceReportSafeBuilder,
} from '@/tests/builders/spaceReport'
import { REPORT_CSV_COLUMNS, reportFileName, toReportCsv, toReportCsvRows, type ReportCsvNames } from '../reportCsv'

const noNames: ReportCsvNames = { getSafeName: () => '', getNetworkName: () => undefined }

describe('toReportCsv', () => {
  it('writes the 15 columns, then one row per Safe account, network and asset', () => {
    const safe = spaceReportSafeBuilder()
      .with({ assets: [spaceReportAssetBuilder().build(), spaceReportAssetBuilder().build()] })
      .build()
    const report = spaceReportBuilder()
      .with({ safes: [safe, spaceReportSafeBuilder().build()] })
      .build()

    const [header, ...lines] = toReportCsv(report, noNames).split('\n')

    expect(header).toBe(REPORT_CSV_COLUMNS.map((column) => `"${column}"`).join(','))
    expect(REPORT_CSV_COLUMNS).toHaveLength(15)
    expect(lines).toHaveLength(3)
  })

  it.each(['=HYPERLINK("x")', '+1', '-1', '@sum'])('stops %s in a Safe name from running as a formula', (name) => {
    const report = spaceReportBuilder()
      .with({ safes: [spaceReportSafeBuilder().with({ name }).build()] })
      .build()

    const csv = toReportCsv(report, noNames)

    expect(csv).toContain(`"'${name.replace(/"/g, '""')}"`)
  })

  it('keeps a negative value numeric', () => {
    const loan = spaceReportAssetBuilder().with({ kind: 'position', positionType: 'loan', value: '-500000' }).build()
    const report = spaceReportBuilder()
      .with({
        safes: [
          spaceReportSafeBuilder()
            .with({ assets: [loan] })
            .build(),
        ],
      })
      .build()

    const csv = toReportCsv(report, noNames)

    expect(csv).toContain('"-500000"')
    expect(csv).not.toContain(`"'-`)
  })
})

describe('toReportCsvRows', () => {
  it('writes the report time, currency and network on every row of an asset', () => {
    const asset = spaceReportAssetBuilder()
      .with({ balance: '412500000000000000000', decimals: 18, price: '3450', value: '1423125', tokenAddress: null })
      .build()
    const safe = spaceReportSafeBuilder()
      .with({ chainId: '1', assets: [asset] })
      .build()
    const report = spaceReportBuilder()
      .with({ currency: 'USD', safes: [safe] })
      .build()
    const names: ReportCsvNames = { ...noNames, getNetworkName: (chainId) => (chainId === '1' ? 'Ethereum' : '') }

    expect(toReportCsvRows(report, names)).toEqual([
      {
        as_of_utc: report.generatedAt,
        safe_name: safe.name,
        safe_address: safe.address,
        network: 'Ethereum',
        chain_id: '1',
        type: 'token',
        protocol: '',
        asset_symbol: asset.symbol,
        asset_name: asset.name,
        token_address: '',
        quantity: '412.5',
        currency: 'USD',
        price: '3450',
        value: '1423125',
        status: 'ok',
      },
    ])
  })

  it('writes the protocol and the position type of a position', () => {
    const deposit = spaceReportAssetBuilder()
      .with({ kind: 'position', protocol: 'Aave V3', positionType: 'deposit' })
      .build()
    const report = spaceReportBuilder()
      .with({
        safes: [
          spaceReportSafeBuilder()
            .with({ assets: [deposit] })
            .build(),
        ],
      })
      .build()

    const [row] = toReportCsvRows(report, noNames)

    expect(row).toMatchObject({ type: 'deposit', protocol: 'Aave V3' })
  })

  it('leaves the price and value empty for an unpriced asset', () => {
    const unpriced = spaceReportAssetBuilder().with({ price: null, value: null }).build()
    const report = spaceReportBuilder()
      .with({
        safes: [
          spaceReportSafeBuilder()
            .with({ assets: [unpriced] })
            .build(),
        ],
      })
      .build()

    const [row] = toReportCsvRows(report, noNames)

    expect(row).toMatchObject({ price: '', value: '', status: 'ok' })
  })

  it('writes one unavailable row, without asset or value, for a Safe account that could not be read', () => {
    const report = spaceReportBuilder()
      .with({ safes: [unavailableSpaceReportSafeBuilder().build()] })
      .build()

    expect(toReportCsvRows(report, noNames)).toEqual([
      expect.objectContaining({ asset_symbol: '', quantity: '', price: '', value: '', status: 'unavailable' }),
    ])
  })

  it('writes one zero row for a Safe account that holds nothing', () => {
    const report = spaceReportBuilder()
      .with({ safes: [spaceReportSafeBuilder().with({ assets: [], total: '0' }).build()] })
      .build()

    expect(toReportCsvRows(report, noNames)).toEqual([
      expect.objectContaining({ asset_symbol: '', quantity: '0', value: '0', status: 'ok' }),
    ])
  })

  it('names a Safe account after the Workspace address book first', () => {
    const report = spaceReportBuilder()
      .with({ safes: [spaceReportSafeBuilder().with({ name: 'Treasury main' }).build()] })
      .build()

    const [row] = toReportCsvRows(report, { ...noNames, getSafeName: () => 'Local name' })

    expect(row.safe_name).toBe('Treasury main')
  })

  it('names a Safe account after the local address book when the Workspace has no name', () => {
    const report = spaceReportBuilder()
      .with({ safes: [spaceReportSafeBuilder().with({ name: null }).build()] })
      .build()

    const [row] = toReportCsvRows(report, { ...noNames, getSafeName: () => 'Local name' })

    expect(row.safe_name).toBe('Local name')
  })

  it('names a Safe account by its short address when no address book has a name', () => {
    const safe = spaceReportSafeBuilder().with({ name: null }).build()
    const report = spaceReportBuilder()
      .with({ safes: [safe] })
      .build()

    const [row] = toReportCsvRows(report, noNames)

    expect(row.safe_name).toBe(shortenAddress(safe.address))
  })

  it('writes the chain ID as the network when the chain is unknown', () => {
    const chainId = faker.string.numeric(5)
    const report = spaceReportBuilder()
      .with({ safes: [spaceReportSafeBuilder().with({ chainId }).build()] })
      .build()

    const [row] = toReportCsvRows(report, noNames)

    expect(row.network).toBe(chainId)
  })
})

describe('reportFileName', () => {
  it('names the file after the Workspace and the report date', () => {
    expect(reportFileName('Acme Treasury', '2026-12-01T09:30:00.000Z')).toBe(
      'safe-balances_acme-treasury_2026-12-01.csv',
    )
  })

  it('falls back to "workspace" when the name has no letters or digits', () => {
    expect(reportFileName('🚀', '2026-12-01T09:30:00.000Z')).toBe('safe-balances_workspace_2026-12-01.csv')
  })
})
