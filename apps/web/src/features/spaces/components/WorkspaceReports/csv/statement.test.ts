import { faker } from '@faker-js/faker'
import type { HoldingDto, ReportStatementDto, StatementSafeDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { chainBuilder } from '@/tests/builders/chains'
import { toBalanceStatement, toCsvRows } from './statement'

const OPTIMISM_USDC = '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85'

const holding = (overrides: Partial<HoldingDto> = {}): HoldingDto => ({
  chainId: '1',
  tokenAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
  fungibleId: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
  type: 'wallet',
  protocol: null,
  symbol: 'USDC',
  name: 'USD Coin',
  quantity: '2150000',
  price: '1',
  value: '2150000',
  ...overrides,
})

const safe = (overrides: Partial<StatementSafeDto> = {}): StatementSafeDto => ({
  chainId: '1',
  address: faker.finance.ethereumAddress(),
  name: faker.lorem.word(),
  status: 'ok',
  source: 'zerion',
  fetchedAt: '2026-12-01T00:01:00Z',
  total: '2150000',
  holdings: [holding()],
  ...overrides,
})

const statement = (overrides: Partial<ReportStatementDto> = {}): ReportStatementDto => ({
  period: '2026-11',
  periodEnd: '2026-11-30',
  state: 'complete',
  fiatCode: 'USD',
  total: '2150000',
  safeCount: 1,
  capturedAt: '2026-12-01T00:00:00Z',
  closedAt: '2026-12-01T00:10:00Z',
  safes: [safe()],
  ...overrides,
})

const configs = ['1', '10'].map((chainId) =>
  chainBuilder()
    .with({ chainId, chainName: `Chain ${chainId}` })
    .build(),
)

describe('toBalanceStatement', () => {
  it('names the period, the price time in UTC and the file', () => {
    const result = toBalanceStatement(statement(), 'Acme Treasury', configs)

    expect(result).toMatchObject({
      workspaceName: 'Acme Treasury',
      asOf: 'End of November 2026. Prices at 00:00 UTC on 1 December 2026.',
      total: '$2,150,000.00',
      totalCopyValue: '2150000',
      fileName: 'safe-balances_acme-treasury_2026-11-30.csv',
    })
  })

  it('dates the file of Now by the time it was read', () => {
    const result = toBalanceStatement(
      statement({ period: 'now', periodEnd: null, capturedAt: '2026-12-04T14:05:00Z' }),
      'Acme',
      configs,
    )

    expect(result.asOf).toBe('Now. Prices at 14:05 UTC on 4 December 2026.')
    expect(result.fileName).toBe('safe-balances_acme_2026-12-04.csv')
  })

  it('groups a Safe account across networks and sums its subtotal exactly', () => {
    const address = faker.finance.ethereumAddress()
    const result = toBalanceStatement(
      statement({
        safes: [
          safe({ address, total: '0.1', holdings: [holding({ value: '0.1' })] }),
          safe({
            address,
            chainId: '10',
            total: '0.2',
            holdings: [holding({ chainId: '10', tokenAddress: OPTIMISM_USDC, value: '0.2' })],
          }),
        ],
      }),
      'Acme',
      configs,
    )

    expect(result.groups).toHaveLength(1)
    expect(result.groups[0].subtotal).toBe('$0.30')
    expect(result.groups[0].lines.map((line) => line.network)).toEqual(['Chain 1', 'Chain 10'])
  })

  it('marks a Safe account that could not be read', () => {
    const unread = safe({ status: 'unavailable', total: null, holdings: [], name: null })

    const [group] = toBalanceStatement(statement({ safes: [unread] }), 'Acme', configs).groups

    expect(group).toMatchObject({
      name: shortenAddress(unread.address),
      subtotal: '—',
      isUnavailable: true,
      lines: [],
    })
  })

  it('marks a Safe account as partial when one of its networks could not be read', () => {
    const address = faker.finance.ethereumAddress()
    const read = safe({ address, total: '100' })
    const unread = safe({ address, chainId: '10', status: 'unavailable', total: null, holdings: [] })

    const [group] = toBalanceStatement(statement({ safes: [read, unread] }), 'Acme', configs).groups

    expect(group).toMatchObject({ subtotal: '$100.00', isUnavailable: false, isPartial: true })
  })

  it('does not mark a Safe account as partial when every network was read', () => {
    const [group] = toBalanceStatement(statement(), 'Acme', configs).groups

    expect(group.isPartial).toBe(false)
  })
})

describe('toCsvRows', () => {
  it('writes a row per holding with the decimal strings as they are', () => {
    const debt = holding({ type: 'loan', protocol: 'Aave V3', quantity: '-200000.123456789', value: '-200000.12' })
    const entry = safe({ holdings: [debt] })

    const [row] = toCsvRows(statement({ safes: [entry] }), configs)

    expect(row).toEqual({
      as_of_utc: '2026-12-01T00:00:00Z',
      safe_name: entry.name,
      safe_address: entry.address,
      network: 'Chain 1',
      chain_id: '1',
      type: 'loan',
      protocol: 'Aave V3',
      asset_symbol: 'USDC',
      asset_name: 'USD Coin',
      token_address: debt.tokenAddress,
      quantity: '-200000.123456789',
      price: '1',
      value: '-200000.12',
      currency: 'USD',
      status: 'ok',
    })
  })

  it('keeps a row for a Safe account that could not be read', () => {
    const rows = toCsvRows(statement({ safes: [safe({ status: 'unavailable', total: null, holdings: [] })] }), configs)

    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ status: 'unavailable', asset_symbol: '', value: '' })
  })
})
