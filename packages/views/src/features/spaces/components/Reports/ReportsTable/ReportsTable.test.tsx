import { faker } from '@faker-js/faker'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'

import { ReportsTable } from '@safe-global/views/features/spaces/components/Reports/ReportsTable/ReportsTable'
import type { ReportRow } from '@safe-global/views/features/spaces/components/Reports/types'

const ROW_ID = '2026-11'
const ROW_LABEL = 'End of November 2026'
const TOTAL_COPY_VALUE = '18558546.50'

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

  it('shows no empty state under the open row when its breakdown failed to load', () => {
    renderTable({ openRowId: ROW_ID, isBreakdownFailed: true })

    expect(screen.queryByText('No Safe accounts in this report.')).not.toBeInTheDocument()
  })

  it('says the open report has no assets when it lists none by asset', () => {
    renderTable({ openRowId: ROW_ID, breakdownView: 'asset' })

    expect(screen.getByText('No assets in this report.')).toBeInTheDocument()
  })
})
