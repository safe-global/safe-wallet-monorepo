import { faker } from '@faker-js/faker'
import type {
  AssetBreakdownDto,
  ReportSummaryDto,
  SafeBreakdownDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { chainBuilder } from '@/tests/builders/chains'
import { toAssetLines, toChange, toReportRow, toSafeLines } from './reportRows'

const summary = (overrides: Partial<ReportSummaryDto>): ReportSummaryDto => ({
  period: '2026-11',
  periodEnd: '2026-11-30',
  state: 'complete',
  fiatCode: 'USD',
  total: '18120334.12',
  safeCount: 4,
  capturedAt: '2026-12-01T00:00:00Z',
  closedAt: '2026-12-01T00:10:00Z',
  previousPeriod: '2026-10',
  change: '278314.24',
  ...overrides,
})

const safeEntry = (overrides: Partial<SafeBreakdownDto>): SafeBreakdownDto => ({
  chainId: '1',
  address: faker.finance.ethereumAddress(),
  name: faker.lorem.word(),
  status: 'ok',
  source: 'zerion',
  fetchedAt: '2026-12-01T00:01:00Z',
  total: '100',
  change: null,
  ...overrides,
})

const configs = ['1', '10'].map((chainId) =>
  chainBuilder()
    .with({ chainId, chainName: `Chain ${chainId}` })
    .build(),
)

describe('toChange', () => {
  const format = (value: string) => value

  it('shows a dash when the periods do not compare', () => {
    expect(toChange(null, '100', format)).toEqual({ amount: '—', tone: 'muted' })
  })

  it('says there was no change', () => {
    expect(toChange('0.00', '100', format)).toEqual({ amount: 'No change', tone: 'muted' })
  })

  it('marks a rise and a fall with their percent', () => {
    expect(toChange('10', '110', format)).toEqual({ amount: '10', percent: '+10%', tone: 'up' })
    expect(toChange('-10', '90', format)).toEqual({ amount: '-10', percent: '−10%', tone: 'down' })
  })
})

describe('toReportRow', () => {
  it('labels a month end and locks its currency', () => {
    const row = toReportRow(summary({}))

    expect(row).toMatchObject({
      id: '2026-11',
      label: 'End of November 2026',
      safeAccounts: '4',
      currency: 'USD',
      isCurrencyLocked: true,
      total: '$18,120,334.12',
      totalCopyValue: '18120334.12',
      change: { amount: '+$278,314.24', percent: '+1.6%', tone: 'up' },
    })
  })

  it('shows Now without a lock, and a dash while the total is unknown', () => {
    const row = toReportRow(summary({ period: 'now', periodEnd: null, total: null, change: null }))

    expect(row.label).toBe('Now')
    expect(row.isCurrencyLocked).toBe(false)
    expect(row.total).toBe('—')
    expect(row.change.amount).toBe('—')
  })
})

describe('toSafeLines', () => {
  it('sums a Safe account across its networks exactly and lists each network', () => {
    const address = faker.finance.ethereumAddress()
    const lines = toSafeLines(
      '2026-11',
      [
        safeEntry({ address, chainId: '1', total: '0.1', change: '0.05' }),
        safeEntry({ address: address.toUpperCase().replace('0X', '0x'), chainId: '10', total: '0.2', change: '0.05' }),
      ],
      configs,
      'USD',
    )

    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({
      balance: '$0.30',
      balanceCopyValue: '0.3',
      networkLabel: '2 networks',
      change: { amount: '+$0.10', tone: 'up' },
    })
    expect(lines[0].networkLines.map((line) => line.balance)).toEqual(['$0.10', '$0.20'])
  })

  it('marks a Safe account that could not be read', () => {
    const entry = safeEntry({ status: 'unavailable', total: null, name: null })

    const [line] = toSafeLines('now', [entry], configs, 'USD')

    expect(line).toMatchObject({
      name: shortenAddress(entry.address),
      networkLabel: 'Chain 1',
      isUnavailable: true,
      balance: '—',
      change: { amount: '—' },
      networkLines: [],
    })
  })

  it('has no change when one of its networks could not be read', () => {
    const address = faker.finance.ethereumAddress()

    const [line] = toSafeLines(
      'now',
      [
        safeEntry({ address, total: '100', change: '10' }),
        safeEntry({ address, chainId: '10', status: 'unavailable', total: null, change: null }),
      ],
      configs,
      'USD',
    )

    expect(line.balance).toBe('$100.00')
    expect(line.change.amount).toBe('—')
  })

  it('marks a Safe account as partial when some of its networks could not be read', () => {
    const address = faker.finance.ethereumAddress()

    const [line] = toSafeLines(
      'now',
      [safeEntry({ address, total: '100' }), safeEntry({ address, chainId: '10', status: 'unavailable', total: null })],
      configs,
      'USD',
    )

    expect(line).toMatchObject({ isPartial: true, isUnavailable: false, isRemoved: false })
  })

  it('marks a Safe account that left the Workspace, with its fall to zero', () => {
    const [line] = toSafeLines(
      '2026-11',
      [safeEntry({ status: 'removed', total: '0', change: '-250' })],
      configs,
      'USD',
    )

    expect(line).toMatchObject({
      isRemoved: true,
      isPartial: false,
      balance: '$0.00',
      change: { amount: '−$250.00', tone: 'down' },
    })
  })

  it('shows a dash for a malformed amount instead of failing the page', () => {
    const [line] = toSafeLines('now', [safeEntry({ total: '1e5', change: 'x' })], configs, 'USD')

    expect(line.balance).toBe('—')
    expect(line.change.amount).toBe('—')
  })
})

describe('toAssetLines', () => {
  const asset = (overrides: Partial<AssetBreakdownDto>): AssetBreakdownDto => ({
    assetId: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
    symbol: 'USDC',
    name: 'USD Coin',
    type: 'wallet',
    protocol: null,
    chainIds: ['1'],
    quantity: '6410000.5',
    value: '6410000.5',
    quantityChange: '120000',
    valueChange: '120000',
    ...overrides,
  })

  it('shows a token with its quantity change in the token', () => {
    const [line] = toAssetLines([asset({})], configs, 'USD')

    expect(line).toMatchObject({
      symbol: 'USDC',
      kind: 'Token',
      quantity: '6,410,000.5',
      quantityChange: { amount: '+120,000 USDC', percent: '+1.9%', tone: 'up' },
      balance: '$6,410,000.50',
    })
  })

  it('names a position by its protocol and shows debt as negative', () => {
    const [line] = toAssetLines(
      [asset({ symbol: 'USDT', type: 'loan', protocol: 'Aave V3', quantity: '-200000', value: '-200000' })],
      configs,
      'USD',
    )

    expect(line).toMatchObject({ kind: 'Aave V3 position', quantity: '−200,000', balance: '−$200,000.00' })
  })

  it('names the networks of assets that share a symbol but not an assetId', () => {
    const lines = toAssetLines(
      [
        asset({ assetId: '1:0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', chainIds: ['1'] }),
        asset({ assetId: '10:0x7F5c764cBc14f9669B88837ca1490cCa17c31607', chainIds: ['10'] }),
      ],
      configs,
      'USD',
    )

    expect(lines.map((line) => line.network)).toEqual(['Chain 1', 'Chain 10'])
  })

  it('shows no network for an asset whose symbol is unique, or shared only by its own positions', () => {
    const lines = toAssetLines([asset({}), asset({ type: 'deposit', protocol: 'Aave V3' })], configs, 'USD')

    expect(lines.map((line) => line.network)).toEqual([undefined, undefined])
  })

  it('shows a dash for an asset without a price', () => {
    const [line] = toAssetLines([asset({ value: null })], configs, 'USD')

    expect(line.balance).toBe('—')
    expect(line.balanceCopyValue).toBe('')
  })
})
