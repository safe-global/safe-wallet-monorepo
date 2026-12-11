import { faker } from '@faker-js/faker'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'

import { ReportsTable } from '@safe-global/views/features/spaces/components/Reports/ReportsTable/ReportsTable'
import type {
  ReportAssetLine,
  ReportChange,
  ReportNetworkLine,
  ReportRow,
  ReportSafeLine,
} from '@safe-global/views/features/spaces/components/Reports/types'
import type { ChainInfo } from '@safe-global/views/features/spaces/types'

const ROW_ID = '2026-11'
const ROW_LABEL = 'End of November 2026'
const TOTAL_COPY_VALUE = '18558546.50'
const SAFE_LINE_ID = '2026-11|treasury'
const SAFE_NAME = 'Treasury'
const SAFE_HREF = '/home?safe=eth:treasury'
const SHORT_ADDRESS = '0x7443...5289'
const NETWORK: ChainInfo = { chainId: '1', chainName: 'Ethereum', chainLogoUri: null, shortName: 'eth' }

const noChange = (): ReportChange => ({ amount: faker.finance.amount(), tone: 'muted' })

const networkLine = (): ReportNetworkLine => ({
  id: faker.string.uuid(),
  network: NETWORK,
  change: noChange(),
  balance: faker.finance.amount(),
  balanceCopyValue: faker.finance.amount(),
})

const safeLine = (overrides: Partial<ReportSafeLine> = {}): ReportSafeLine => ({
  id: SAFE_LINE_ID,
  name: SAFE_NAME,
  address: SHORT_ADDRESS,
  networks: [NETWORK],
  networkLabel: NETWORK.chainName,
  change: noChange(),
  balance: faker.finance.amount(),
  balanceCopyValue: faker.finance.amount(),
  isUnavailable: false,
  isPartial: false,
  isRemoved: false,
  networkLines: [],
  ...overrides,
})

const assetLine = (overrides: Partial<ReportAssetLine> = {}): ReportAssetLine => ({
  id: faker.string.uuid(),
  symbol: faker.finance.currencyCode(),
  kind: 'Token',
  quantity: faker.finance.amount(),
  quantityChange: noChange(),
  balance: faker.finance.amount(),
  balanceCopyValue: faker.finance.amount(),
  ...overrides,
})

const reportRow = (overrides: Partial<ReportRow> = {}): ReportRow => ({
  id: ROW_ID,
  label: ROW_LABEL,
  safeAccounts: String(faker.number.int({ min: 1, max: 9 })),
  currency: 'USD',
  isCurrencyLocked: false,
  change: { amount: faker.finance.amount(), tone: 'up' },
  total: faker.finance.amount(),
  totalCopyValue: TOTAL_COPY_VALUE,
  bySafeAccount: [],
  byAsset: [],
  ...overrides,
})

const renderTable = (props: Partial<ComponentProps<typeof ReportsTable>> = {}) => {
  const handlers = {
    onToggleRow: jest.fn(),
    onBreakdownViewChange: jest.fn(),
    onToggleSafeLine: jest.fn(),
    onExport: jest.fn(),
    onCopy: jest.fn(),
  }
  render(
    <ReportsTable rows={[reportRow()]} breakdownView="safeAccount" openSafeLineIds={[]} {...handlers} {...props} />,
  )
  return handlers
}

const renderOpenRow = (row: Partial<ReportRow>, props: Partial<ComponentProps<typeof ReportsTable>> = {}) =>
  renderTable({ rows: [reportRow(row)], openRowId: ROW_ID, ...props })

const openSafeCard = async () => {
  screen.getByRole('link', { name: new RegExp(SAFE_NAME) }).focus()
  await userEvent.keyboard('{Enter}')
}

describe('ReportsTable', () => {
  it('toggles a row once from the keyboard on its expand button', async () => {
    const { onToggleRow } = renderTable()

    screen.getByRole('button', { name: ROW_LABEL }).focus()
    await userEvent.keyboard('{Enter}')

    expect(onToggleRow).toHaveBeenCalledTimes(1)
    expect(onToggleRow).toHaveBeenCalledWith(ROW_ID)
  })

  it('toggles a row once when the mouse clicks elsewhere on it', async () => {
    const { onToggleRow } = renderTable()

    await userEvent.click(screen.getByRole('cell', { name: 'USD' }))

    expect(onToggleRow).toHaveBeenCalledTimes(1)
    expect(onToggleRow).toHaveBeenCalledWith(ROW_ID)
  })

  it('marks the open row as expanded', () => {
    renderTable({ openRowId: ROW_ID })

    expect(screen.getByRole('button', { name: ROW_LABEL })).toHaveAttribute('aria-expanded', 'true')
  })

  it('exports the row without toggling it when Export CSV is clicked', async () => {
    const { onExport, onToggleRow } = renderTable()

    await userEvent.click(screen.getByRole('button', { name: `Export CSV, ${ROW_LABEL}` }))

    expect(onExport).toHaveBeenCalledWith(ROW_ID)
    expect(onToggleRow).not.toHaveBeenCalled()
  })

  it('copies the total without toggling the row when its copy button is clicked', async () => {
    const { onCopy, onToggleRow } = renderTable()

    await userEvent.click(screen.getByRole('button', { name: `Copy balance, ${ROW_LABEL}` }))

    expect(onCopy).toHaveBeenCalledWith(TOTAL_COPY_VALUE)
    expect(onToggleRow).not.toHaveBeenCalled()
  })

  it('switches the breakdown view without toggling the row', async () => {
    const { onBreakdownViewChange, onToggleRow } = renderTable({ openRowId: ROW_ID })

    await userEvent.click(screen.getByRole('button', { name: 'By asset' }))

    expect(onBreakdownViewChange).toHaveBeenCalledWith('asset')
    expect(onToggleRow).not.toHaveBeenCalled()
  })

  it('marks the current breakdown view as pressed', () => {
    renderTable({ openRowId: ROW_ID, breakdownView: 'asset' })

    expect(screen.getByRole('button', { name: 'By asset' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'By Safe account' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('says the open report has no Safe accounts when it lists none', () => {
    renderTable({ openRowId: ROW_ID })

    expect(screen.getByText('No Safe accounts in this report.')).toBeInTheDocument()
  })

  it('says the open report has no assets when it lists none by asset', () => {
    renderTable({ openRowId: ROW_ID, breakdownView: 'asset' })

    expect(screen.getByText('No assets in this report.')).toBeInTheDocument()
  })

  it('says a balance is copied after its copy button is clicked', async () => {
    renderTable()

    await userEvent.click(screen.getByRole('button', { name: `Copy balance, ${ROW_LABEL}` }))

    expect(await screen.findByRole('status')).toHaveTextContent('Copied')
  })

  it.each([
    ['up', 'Increase'],
    ['down', 'Decrease'],
  ] as const)('says in words that an %s change is an %s', (tone, direction) => {
    renderTable({ rows: [reportRow({ change: { amount: faker.finance.amount(), tone } })] })

    expect(screen.getByText(direction)).toBeInTheDocument()
  })

  it.each([
    ['safeAccount', 'Network'],
    ['asset', 'Quantity'],
  ] as const)('heads the columns of the %s breakdown', (breakdownView, header) => {
    renderOpenRow({ bySafeAccount: [safeLine()], byAsset: [assetLine()] }, { breakdownView })

    expect(screen.getByRole('columnheader', { name: header })).toBeInTheDocument()
  })

  it('toggles the networks of a Safe account once from the keyboard on its expand button', async () => {
    const { onToggleSafeLine } = renderOpenRow({ bySafeAccount: [safeLine({ networkLines: [networkLine()] })] })

    screen.getByRole('button', { name: `Networks, ${SAFE_NAME}` }).focus()
    await userEvent.keyboard('{Enter}')

    expect(onToggleSafeLine).toHaveBeenCalledTimes(1)
    expect(onToggleSafeLine).toHaveBeenCalledWith(SAFE_LINE_ID)
  })

  it('does not toggle the networks of a Safe account when its name is clicked', async () => {
    const fullAddress = faker.finance.ethereumAddress()
    const { onToggleSafeLine } = renderOpenRow({
      bySafeAccount: [safeLine({ fullAddress, networkLines: [networkLine()] })],
    })

    await userEvent.click(screen.getByText(SAFE_NAME))

    expect(onToggleSafeLine).not.toHaveBeenCalled()
  })

  it('links a Safe account on one network to its home page', () => {
    renderOpenRow({
      bySafeAccount: [safeLine({ fullAddress: faker.finance.ethereumAddress(), safeHref: SAFE_HREF })],
    })

    expect(screen.getByRole('link', { name: new RegExp(SAFE_NAME) })).toHaveAttribute('href', SAFE_HREF)
  })

  it('shows the whole address of a Safe account when Enter is pressed on it', async () => {
    const fullAddress = faker.finance.ethereumAddress()
    renderOpenRow({ bySafeAccount: [safeLine({ fullAddress, safeHref: SAFE_HREF })] })

    await openSafeCard()

    expect(await screen.findByText(fullAddress)).toBeInTheDocument()
  })

  it('copies the whole address from the card of a Safe account and says it is copied', async () => {
    const fullAddress = faker.finance.ethereumAddress()
    const { onCopy } = renderOpenRow({ bySafeAccount: [safeLine({ fullAddress, safeHref: SAFE_HREF })] })

    await openSafeCard()
    await userEvent.click(await screen.findByRole('button', { name: 'Copy' }))

    expect(onCopy).toHaveBeenCalledWith(fullAddress)
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument()
  })

  it('shows the short address without a link while the whole address is unknown', () => {
    renderOpenRow({ bySafeAccount: [safeLine({ fullAddress: undefined, safeHref: SAFE_HREF })] })

    expect(screen.getByText(SHORT_ADDRESS)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: new RegExp(SAFE_NAME) })).not.toBeInTheDocument()
  })

  it('shows the first letter of an asset that has no logo', () => {
    renderOpenRow({ byAsset: [assetLine({ symbol: 'WBTC', logoUri: undefined })] }, { breakdownView: 'asset' })

    expect(screen.getByText('W')).toBeInTheDocument()
  })
})
