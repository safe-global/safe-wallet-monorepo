import { faker } from '@faker-js/faker'
import { renderHook } from '@testing-library/react'
import type { SpaceReport } from '@safe-global/store/gateway/spaceReports'
import { formatCurrencyPrecise } from '@safe-global/utils/utils/formatNumber'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { chainBuilder } from '@/tests/builders/chains'
import {
  spaceReportAssetBuilder,
  spaceReportBuilder,
  spaceReportSafeBuilder,
  unavailableSpaceReportSafeBuilder,
} from '@/tests/builders/spaceReport'
import { useReportView } from '../useReportView'

jest.mock('@/hooks/useChains')
jest.mock('@/hooks/useAllAddressBooks')

const mockUseChains = jest.requireMock('@/hooks/useChains').default as jest.Mock
const mockUseSafeNameResolver = jest.requireMock('@/hooks/useAllAddressBooks').useSafeNameResolver as jest.Mock

const ETHEREUM = chainBuilder().with({ chainId: '1', chainName: 'Ethereum' }).build()
const BASE = chainBuilder().with({ chainId: '8453', chainName: 'Base' }).build()

const renderView = (report: SpaceReport | undefined, hasError = false) =>
  renderHook(() => useReportView({ report, hasError, workspaceName: faker.company.name() })).result.current

const usd = (value: number | string) => formatCurrencyPrecise(value, 'USD')

describe('useReportView', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseChains.mockReturnValue({ configs: [ETHEREUM, BASE] })
    mockUseSafeNameResolver.mockReturnValue(() => '')
  })

  it('is loading until the report arrives', () => {
    expect(renderView(undefined).status).toBe('loading')
  })

  it('shows the error state when the request failed and nothing was loaded', () => {
    expect(renderView(undefined, true).status).toBe('error')
  })

  it('shows the empty state for a Workspace without Safe accounts', () => {
    const { status, view } = renderView(spaceReportBuilder().with({ safes: [] }).build())

    expect(status).toBe('empty')
    expect(view).toBeUndefined()
  })

  it('shows one row for a Safe account on several networks, with its networks and summed balance', () => {
    const address = spaceReportSafeBuilder().build().address
    const report = spaceReportBuilder()
      .with({
        safes: [
          spaceReportSafeBuilder().with({ address, chainId: '1', total: '100' }).build(),
          spaceReportSafeBuilder().with({ address, chainId: '8453', total: '50.5' }).build(),
        ],
      })
      .build()

    const { status, view } = renderView(report)

    expect(status).toBe('ready')
    expect(view?.bySafeAccount).toEqual([
      expect.objectContaining({
        id: address,
        network: 'Ethereum, Base',
        value: usd(150.5),
        detail: shortenAddress(address),
      }),
    ])
  })

  it('marks an unread Safe account, lists it last and says how many could not be read', () => {
    const unread = unavailableSpaceReportSafeBuilder().with({ chainId: '1' }).build()
    const read = spaceReportSafeBuilder().with({ chainId: '1' }).build()
    const report = spaceReportBuilder()
      .with({ safes: [unread, read] })
      .build()

    const { view } = renderView(report)

    expect(view?.bySafeAccount.map((line) => [line.id, line.isUnavailable])).toEqual([
      [read.address, false],
      [unread.address, true],
    ])
    expect(view?.unreadNotice).toBe('1 of 2 Safe accounts could not be read')
    expect(view?.total).toBe(usd(report.total ?? 0))
  })

  it('notes the network that could not be read for a Safe account read on its other networks', () => {
    const address = spaceReportSafeBuilder().build().address
    const report = spaceReportBuilder()
      .with({
        safes: [
          spaceReportSafeBuilder().with({ address, chainId: '1' }).build(),
          unavailableSpaceReportSafeBuilder().with({ address, chainId: '8453' }).build(),
        ],
      })
      .build()

    const [line] = renderView(report).view?.bySafeAccount ?? []

    expect(line).toMatchObject({ isUnavailable: false, note: 'Could not read Base' })
  })

  it('shows no total and nothing to copy when no Safe account could be read', () => {
    const report = spaceReportBuilder()
      .with({ total: null, safes: [unavailableSpaceReportSafeBuilder().build()] })
      .build()

    const { view } = renderView(report)

    expect(view?.total).toBe('—')
    expect(view?.totalCopyValue).toBeUndefined()
  })

  it('shows no value, not 0, for a Safe account whose assets could not be priced', () => {
    const safe = spaceReportSafeBuilder()
      .with({ total: null, assets: [spaceReportAssetBuilder().with({ price: null, value: null }).build()] })
      .build()
    const report = spaceReportBuilder()
      .with({ total: null, safes: [safe] })
      .build()

    const { view } = renderView(report)

    expect(view?.bySafeAccount[0].value).toBe('—')
    expect(view?.total).toBe('—')
  })

  it('adds up one token held by several Safe accounts on the same network', () => {
    const tokenAddress = spaceReportAssetBuilder().build().tokenAddress
    const asset = (balance: string, value: string) =>
      spaceReportAssetBuilder().with({ tokenAddress, decimals: 6, balance, value }).build()
    const report = spaceReportBuilder()
      .with({
        safes: [
          spaceReportSafeBuilder()
            .with({ chainId: '1', assets: [asset('1000000', '10')] })
            .build(),
          spaceReportSafeBuilder()
            .with({ chainId: '1', assets: [asset('2500000', '25')] })
            .build(),
        ],
      })
      .build()

    const { view } = renderView(report)

    expect(view?.byAsset).toEqual([expect.objectContaining({ network: 'Ethereum', quantity: '3.5', value: usd(35) })])
  })

  it('keeps a token on another network and a DeFi position of the same token apart', () => {
    const token = spaceReportAssetBuilder().build()
    const position = { ...token, kind: 'position' as const, protocol: 'Aave V3', positionType: 'deposit' }
    const report = spaceReportBuilder()
      .with({
        safes: [
          spaceReportSafeBuilder()
            .with({ chainId: '1', assets: [token, position] })
            .build(),
          spaceReportSafeBuilder()
            .with({ chainId: '8453', assets: [token] })
            .build(),
        ],
      })
      .build()

    const { view } = renderView(report)

    expect(view?.byAsset.map((line) => [line.network, line.detail])).toEqual(
      expect.arrayContaining([
        ['Ethereum', undefined],
        ['Ethereum', 'Aave V3 deposit'],
        ['Base', undefined],
      ]),
    )
    expect(view?.byAsset).toHaveLength(3)
  })

  it('lists an unpriced asset last with no value', () => {
    const priced = spaceReportAssetBuilder().with({ value: '1' }).build()
    const unpriced = spaceReportAssetBuilder().with({ price: null, value: null }).build()
    const report = spaceReportBuilder()
      .with({
        safes: [
          spaceReportSafeBuilder()
            .with({ assets: [unpriced, priced] })
            .build(),
        ],
      })
      .build()

    const { view } = renderView(report)

    expect(view?.byAsset.map((line) => line.value)).toEqual([usd(1), '—'])
  })

  it('names a Safe account from the report, then the address book, then its short address', () => {
    const named = spaceReportSafeBuilder().build()
    const inAddressBook = spaceReportSafeBuilder().with({ name: null }).build()
    const unnamed = spaceReportSafeBuilder().with({ name: null }).build()
    const addressBookName = faker.person.firstName()
    mockUseSafeNameResolver.mockReturnValue((address: string) =>
      address === inAddressBook.address ? addressBookName : '',
    )
    const report = spaceReportBuilder()
      .with({ safes: [named, inAddressBook, unnamed] })
      .build()

    const { view } = renderView(report)

    expect(Object.fromEntries(view?.bySafeAccount.map((line) => [line.id, line.name]) ?? [])).toEqual({
      [named.address]: named.name,
      [inAddressBook.address]: addressBookName,
      [unnamed.address]: shortenAddress(unnamed.address),
    })
  })

  it('falls back to the chain ID for a network without a chain config', () => {
    const report = spaceReportBuilder()
      .with({ safes: [spaceReportSafeBuilder().with({ chainId: '999999' }).build()] })
      .build()

    const [line] = renderView(report).view?.bySafeAccount ?? []

    expect(line.network).toBe('Chain 999999')
  })

  it('shows the time of the report in UTC', () => {
    const report = spaceReportBuilder().with({ generatedAt: '2026-12-01T09:30:12.000Z' }).build()

    expect(renderView(report).view?.asOf).toBe('As of 09:30 UTC')
  })
})
