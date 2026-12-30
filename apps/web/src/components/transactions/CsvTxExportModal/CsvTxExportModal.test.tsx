import type { MockedFunction } from 'vitest'
import { act } from 'react'
import { renderWithUserEvent, screen, fireEvent, waitFor } from '@/tests/test-utils'
import { trackEvent } from '@/services/analytics'
import { TX_LIST_EVENTS } from '@/services/analytics/events/txList'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import CsvTxExportModal from './index'
import * as csvExportQueries from '@safe-global/store/gateway/AUTO_GENERATED/csv-export'

vi.mock('@/services/analytics/mixpanel-events', async () => ({
  ...(await vi.importActual('@/services/analytics/mixpanel-events')),
  MixpanelEventParams: {
    DATE_RANGE: 'Date Range',
  },
}))
vi.mock('@/services/analytics', async () => ({
  ...(
    (await vi.importActual('@safe-global/test/mocks/analytics')) as { createAnalyticsMock: () => object }
  ).createAnalyticsMock(),
}))

vi.mock('@/hooks/useDarkMode', () => ({ useDarkMode: () => false }))

const mockLaunchFunction = vi.fn().mockImplementation(() => ({
  unwrap: vi.fn().mockResolvedValue({ id: 'test-job-id', status: 'SUBMITTED' }),
}))
const mockTrackEvent = trackEvent as MockedFunction<typeof trackEvent>
const onClose = vi.fn()
const onExport = vi.fn()

describe('CsvTxExportModal', () => {
  const renderComponent = (hasActiveFilter: boolean = false) =>
    renderWithUserEvent(<CsvTxExportModal onClose={onClose} onExport={onExport} hasActiveFilter={hasActiveFilter} />)

  const selectRange = async (user: ReturnType<typeof renderComponent>['user'], optionName: string) => {
    await user.click(screen.getByLabelText('Date range'))
    await user.click(await screen.findByRole('option', { name: optionName }))
  }

  beforeEach(() => {
    vi.clearAllMocks()

    vi.spyOn(csvExportQueries, 'useCsvExportLaunchExportV1Mutation').mockReturnValue([
      mockLaunchFunction,
      {
        isLoading: false,
        reset: vi.fn(),
      },
    ])
  })

  it('renders modal with message and disabled export button', () => {
    renderComponent()

    expect(
      screen.getByText('The CSV includes transactions from the selected period, suitable for reporting.'),
    ).toBeTruthy()
    expect(screen.queryByText("Transaction history filters won't apply here.")).not.toBeTruthy()
    expect(screen.getByLabelText('Date range')).toBeTruthy()

    const exportBtn = screen.getByRole('button', { name: 'Export' })
    expect(exportBtn).toBeDisabled()
  })

  it('enables export after selecting a preset range', async () => {
    const { user } = renderComponent()

    await selectRange(user, 'Last 30 days')

    expect(screen.getByRole('button', { name: 'Export' })).toBeEnabled()
  })

  it('shows the range label on the closed trigger, not the raw value', async () => {
    const { user } = renderComponent()

    await selectRange(user, 'Last 30 days')

    expect(screen.getByLabelText('Date range')).toHaveTextContent('Last 30 days')
  })

  it('requires both custom dates before enabling export', async () => {
    const { user } = renderComponent()

    await selectRange(user, 'Custom')

    const exportBtn = screen.getByRole('button', { name: 'Export' })
    expect(exportBtn).toBeDisabled()

    await act(async () => fireEvent.change(screen.getByLabelText('From'), { target: { value: '01/02/2023' } }))
    expect(exportBtn).toBeDisabled()

    await act(async () => fireEvent.change(screen.getByLabelText('To'), { target: { value: '02/02/2023' } }))
    expect(exportBtn).toBeEnabled()

    expect(screen.getByText('You can select up to 12 months.')).toBeInTheDocument()
  })

  it('validates from/to date order', async () => {
    const { user } = renderComponent()

    await selectRange(user, 'Custom')

    await act(async () => {
      fireEvent.change(screen.getByLabelText('From'), { target: { value: '02/02/2023' } })
      fireEvent.change(screen.getByLabelText('To'), { target: { value: '01/02/2023' } })
    })

    await waitFor(() => {
      expect(screen.getByText('Must be before "To" date')).toBeInTheDocument()
      expect(screen.getByText('Must be after "From" date')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled()
    })
  })

  it('limits custom date range to 12 months', async () => {
    const { user } = renderComponent()

    await selectRange(user, 'Custom')

    expect(screen.getByText('You can select up to 12 months.')).toBeInTheDocument()

    await act(async () => {
      fireEvent.change(screen.getByLabelText('From'), { target: { value: '01/02/2022' } })
      fireEvent.change(screen.getByLabelText('To'), { target: { value: '02/03/2023' } })
    })

    await waitFor(() => {
      expect(screen.getByText('Date range cannot exceed 12 months.')).toBeInTheDocument()
      expect(screen.queryByText('You can select up to 12 months.')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled()
    })
  })

  it('shows warning when filters are active', () => {
    renderComponent(true)

    expect(screen.getByText("Transaction history filters won't apply here.")).toBeInTheDocument()
  })

  it('should track CSV_EXPORT_SUBMITTED event with DATE_RANGE parameter when form is submitted', async () => {
    const { user } = renderComponent()

    await selectRange(user, 'Last 30 days')

    const exportBtn = screen.getByRole('button', { name: 'Export' })
    await act(async () => fireEvent.click(exportBtn))

    await waitFor(() => {
      expect(mockTrackEvent).toHaveBeenCalledWith(TX_LIST_EVENTS.CSV_EXPORT_SUBMITTED, {
        [MixpanelEventParams.DATE_RANGE]: 'Last 30 days',
      })
    })
  })
})
