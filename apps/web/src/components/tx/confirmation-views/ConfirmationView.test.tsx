import type { TransactionPreview } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { renderWithUserEvent, screen } from '@/tests/test-utils'
import { basicTypesActions, multiSendTxDataBuilder, multiSendTxInfo } from '@/tests/builders/dataDecoded'
import * as DecodedDataModule from '@/components/transactions/TxDetails/TxData/DecodedData'
import ConfirmationView from '.'

vi.mock('@/services/observability', async () => ({
  ...(await vi.importActual('@/services/observability')),
  captureRenderError: vi.fn(),
}))

const batchPreview = (actions: ReturnType<typeof basicTypesActions>): TransactionPreview => ({
  txInfo: multiSendTxInfo(actions.length),
  txData: multiSendTxDataBuilder(actions).build(),
})

describe('ConfirmationView with decoded data', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders every action of a batch that uses every ABI type', async () => {
    const actions = basicTypesActions()
    const { user } = renderWithUserEvent(<ConfirmationView txPreview={batchPreview(actions)} />)

    await user.click(screen.getByTestId('expande-all-btn'))

    expect(screen.getAllByTestId('action-item')).toHaveLength(actions.length)
    expect(screen.queryByText('Error parsing data')).not.toBeInTheDocument()
  }, 15_000)

  it('keeps the rest of the review when the decoded data cannot be rendered', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(DecodedDataModule, 'default').mockImplementation(() => {
      throw new Error('Cannot render decoded value')
    })
    const actions = basicTypesActions().slice(0, 2)
    const { user } = renderWithUserEvent(
      <ConfirmationView txPreview={batchPreview(actions)}>
        <div>Review footer</div>
      </ConfirmationView>,
    )

    await user.click(screen.getByTestId('expande-all-btn'))

    expect(screen.getAllByText('Error parsing data')).toHaveLength(actions.length)
    expect(screen.getAllByTestId('action-item')).toHaveLength(actions.length)
    expect(screen.getByText('Review footer')).toBeInTheDocument()
  })
})
