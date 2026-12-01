import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ACME_REPORT_VIEW } from '../mocks/fixtures'
import { ReportsNowPage, type ReportsNowPageProps } from '../ReportsNowPage'

const renderPage = (props: Partial<ReportsNowPageProps> = {}) => {
  const handlers = { onRetry: jest.fn(), onCopy: jest.fn(), onDownload: jest.fn() }
  render(<ReportsNowPage status="ready" report={ACME_REPORT_VIEW} {...handlers} {...props} />)
  return handlers
}

describe('ReportsNowPage', () => {
  it('opens the statement from Export CSV and downloads from it', async () => {
    const { onDownload } = renderPage()

    await userEvent.click(screen.getByRole('button', { name: 'Export CSV' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Download CSV' }))

    expect(screen.getByText(ACME_REPORT_VIEW.exportPreview.fileName)).toBeInTheDocument()
    expect(onDownload).toHaveBeenCalledTimes(1)
  })

  it('switches the breakdown to assets', async () => {
    renderPage()

    await userEvent.click(screen.getByRole('button', { name: 'By asset' }))

    expect(screen.getByRole('columnheader', { name: 'Quantity' })).toBeInTheDocument()
    expect(screen.getByText('Aave V3 deposit')).toBeInTheDocument()
  })

  it('offers to read the unread Safe accounts again', async () => {
    const { onRetry } = renderPage()

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(screen.getByText(ACME_REPORT_VIEW.unreadNotice!)).toBeInTheDocument()
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('keeps Export CSV disabled while loading', () => {
    renderPage({ status: 'loading', report: undefined })

    expect(screen.getByTestId('reports-loading')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeDisabled()
  })

  it('offers to try again when the report could not be loaded', async () => {
    const { onRetry } = renderPage({ status: 'error', report: undefined })

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(screen.queryByRole('button', { name: 'Export CSV' })).not.toBeInTheDocument()
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('shows the empty state for a Workspace without Safe accounts', () => {
    renderPage({ status: 'empty', report: undefined })

    expect(screen.getByText('No Safe accounts yet')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Export CSV' })).not.toBeInTheDocument()
  })
})
