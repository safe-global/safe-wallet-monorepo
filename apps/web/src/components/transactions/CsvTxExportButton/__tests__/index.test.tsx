import type { MockedFunction } from 'vitest'
import { fireEvent, render, screen } from '@/tests/test-utils'
import { trackEvent } from '@/services/analytics'
import { TX_LIST_EVENTS } from '@/services/analytics/events/txList'
import CsvTxExportButton from '../index'
import * as csvExportQueries from '@safe-global/store/gateway/AUTO_GENERATED/csv-export'

vi.mock('@/services/analytics', async () =>
  (
    (await vi.importActual('@safe-global/test/mocks/analytics')) as { createAnalyticsMock: () => object }
  ).createAnalyticsMock(),
)

let mockIsOwnerOrProposer = true
vi.mock('@/components/common/OnlyOwnerOrProposer', () => {
  return {
    default: function MockOnlyOwnerOrProposer({ children }: { children: (isOk: boolean) => React.ReactNode }) {
      return <>{children(mockIsOwnerOrProposer)}</>
    },
  }
})

const mockTrackEvent = trackEvent as MockedFunction<typeof trackEvent>

describe('CsvTxExportButton', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockIsOwnerOrProposer = true

    vi.spyOn(csvExportQueries, 'useCsvExportGetExportStatusV1Query').mockImplementation(() => ({
      data: undefined,
      refetch: vi.fn(),
    }))
  })

  it('should track CSV_EXPORT_CLICKED event when export button is clicked', () => {
    const { getByText } = render(<CsvTxExportButton hasActiveFilter={false} />)

    const exportButton = getByText('Export')
    fireEvent.click(exportButton)

    expect(mockTrackEvent).toHaveBeenCalledWith(TX_LIST_EVENTS.CSV_EXPORT_CLICKED, undefined)
  })

  it('should render export button correctly', () => {
    const { getByText } = render(<CsvTxExportButton hasActiveFilter={false} />)

    expect(getByText('Export')).toBeInTheDocument()
  })

  it('should open CSV export modal when export button is clicked', () => {
    const { getByText } = render(<CsvTxExportButton hasActiveFilter={false} />)

    const exportButton = getByText('Export')
    fireEvent.click(exportButton)

    expect(screen.getByLabelText('Date range')).toBeInTheDocument()
    expect(
      screen.getByText('The CSV includes transactions from the selected period, suitable for reporting.'),
    ).toBeInTheDocument()
  })

  it('should pass hasActiveFilter prop to modal correctly', () => {
    const { getByText } = render(<CsvTxExportButton hasActiveFilter={true} />)

    const exportButton = getByText('Export')
    fireEvent.click(exportButton)

    expect(screen.getByText("Transaction history filters won't apply here.")).toBeInTheDocument()
  })

  it('should disable export button when user is not owner or proposer', () => {
    mockIsOwnerOrProposer = false

    const { getByText } = render(<CsvTxExportButton hasActiveFilter={false} />)

    expect(getByText('Export')).toBeDisabled()
  })
})
