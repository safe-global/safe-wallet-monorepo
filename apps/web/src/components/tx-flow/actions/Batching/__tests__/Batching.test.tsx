import type { Mock, MockedFunction } from 'vitest'
import { faker } from '@faker-js/faker'
import { fireEvent, waitFor } from '@testing-library/react'
import { OperationType } from '@safe-global/types-kit'
import { Multi_send__factory } from '@safe-global/utils/types/contracts/factories/@safe-global/safe-deployments/dist/assets/v1.3.0'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { render as renderTestUtils, screen } from '@/tests/test-utils'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { createMockSafeTransaction } from '@/tests/transactions'
import { mockHasFeature, mockIsSafeOwner } from '@/tests/mocks/hooks'
import { getStoreInstance } from '@/store'
import useSafeInfo from '@/hooks/useSafeInfo'
import BatchingSlot, { Batching } from '..'
import { initialContext, TxFlowContext, type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { SlotName, SlotProvider } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import { useSlotIds } from '@/components/tx-flow/slots/hooks/useSlotIds'
import { TxModalContext } from '@/components/tx-flow'
import { txDataBuilder, txInfoBuilder } from '@/tests/builders/safeTx'
import { BATCH_EVENTS } from '@/services/analytics/events/batching'
import { trackEvent } from '@/services/analytics'
import type { TransactionPreview } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { useGetWorkspaceNoteProposal } from '@/features/tx-notes/public/hooks/useWorkspaceNoteDraft'
import { workspaceNoteProposalBuilder } from '@/tests/builders/workspaceNote'

vi.mock('@/hooks/useSafeInfo')
vi.mock('@/hooks/useIsSafeOwner')
vi.mock('@/hooks/useChains')
vi.mock('@/features/tx-notes/public/hooks/useWorkspaceNoteDraft', async () => ({
  ...(await vi.importActual('@/features/tx-notes/public/hooks/useWorkspaceNoteDraft')),
  useGetWorkspaceNoteProposal: vi.fn(),
}))
vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))

const mockUseSafeInfo = useSafeInfo as MockedFunction<typeof useSafeInfo>
const mockUseChains = (await import('@/hooks/useChains')).default as Mock
const safeInfo = extendedSafeInfoBuilder().build()

const setTxFlow = vi.fn()
const setSubmitError = vi.fn()
const setIsSubmitLoading = vi.fn()
const onSubmitSuccess = vi.fn()

const safeTxContext: Omit<SafeTxContextParams, 'safeTx'> = {
  setSafeTx: vi.fn(),
  setSafeMessage: vi.fn(),
  setSafeMessageHash: vi.fn(),
  setSafeTxError: vi.fn(),
  setNonce: vi.fn(),
  setNonceNeeded: vi.fn(),
  setSafeTxGas: vi.fn(),
  setTxOrigin: vi.fn(),
  isReadOnly: false,
  setFeeGasToken: vi.fn(),
}

const render = (
  safeTx: SafeTxContextParams['safeTx'],
  txFlowContext: Partial<TxFlowContextType> = {},
  txPreview?: TransactionPreview,
) =>
  renderTestUtils(
    <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: vi.fn() }}>
      <TxFlowContext.Provider value={{ ...initialContext, setSubmitError, setIsSubmitLoading, ...txFlowContext }}>
        <SafeTxContext.Provider value={{ ...safeTxContext, safeTx }}>
          <Batching
            onSubmit={vi.fn()}
            onSubmitSuccess={onSubmitSuccess}
            onChange={vi.fn()}
            options={[{ id: 'batching', label: 'Add to batch' }]}
            slotId="batching"
            txPreview={txPreview}
          />
        </SafeTxContext.Provider>
      </TxFlowContext.Provider>
    </TxModalContext.Provider>,
  )

const ComboSubmitSlotIds = () => (
  <span data-testid="combo-submit-slot-ids">{useSlotIds(SlotName.ComboSubmit).join(' ')}</span>
)

const renderSlot = (txFlowContext: Partial<TxFlowContextType> = {}) => {
  const safeTx = createMockSafeTransaction({ to: faker.finance.ethereumAddress(), data: '0x' })

  return renderTestUtils(
    <SlotProvider>
      <TxFlowContext.Provider value={{ ...initialContext, isCreation: true, ...txFlowContext }}>
        <SafeTxContext.Provider value={{ ...safeTxContext, safeTx }}>
          <BatchingSlot />
          <ComboSubmitSlotIds />
        </SafeTxContext.Provider>
      </TxFlowContext.Provider>
    </SlotProvider>,
  )
}

const selectAllBatchItems = () =>
  Object.values(getStoreInstance().getState().batch).flatMap((bySafe) => Object.values(bySafe).flat())

const getWorkspaceNote = vi.fn()
const selectNoteNotBatchedWarnings = () =>
  getStoreInstance()
    .getState()
    .notifications.filter(({ groupKey }) => groupKey === 'workspace-note-not-batched')

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  getWorkspaceNote.mockReturnValue(undefined)
  vi.mocked(useGetWorkspaceNoteProposal).mockReturnValue(getWorkspaceNote)
  mockUseChains.mockReturnValue({ configs: [] })
  mockUseSafeInfo.mockReturnValue({
    safe: safeInfo,
    safeAddress: safeInfo.address.value,
    safeLoading: false,
    safeLoaded: true,
    safeError: undefined,
  })
})

describe('Batching slot', () => {
  beforeEach(() => {
    mockIsSafeOwner(true)
    mockHasFeature({ [FEATURES.BATCHING]: true })
  })

  it('offers Add to batch for a new transaction of an owner', () => {
    renderSlot()

    expect(screen.getByTestId('combo-submit-slot-ids')).toHaveTextContent('batching')
  })

  it('does not offer Add to batch for an on-chain rejection', () => {
    renderSlot({ isBatchable: false })

    expect(screen.getByTestId('combo-submit-slot-ids')).not.toHaveTextContent('batching')
  })
})

describe('Batching action', () => {
  it('stores the transaction in the batch and closes the flow without contacting the gateway', async () => {
    const to = faker.finance.ethereumAddress()
    const safeTx = createMockSafeTransaction({ to, data: '0x', value: '7' })

    const { getByTestId } = render(safeTx)
    fireEvent.click(getByTestId('combo-submit-batching'))

    await waitFor(() => {
      expect(setTxFlow).toHaveBeenCalledWith(undefined)
    })
    expect(selectAllBatchItems()).toEqual([
      expect.objectContaining({ txData: { to, value: '7', data: '0x', operation: OperationType.Call } }),
    ])
    expect(onSubmitSuccess).toHaveBeenCalledWith({ isExecuted: false })
    expect(setSubmitError).not.toHaveBeenCalledWith(expect.any(Error))
  })

  it('warns that a written Workspace note is not kept in the batch', async () => {
    getWorkspaceNote.mockReturnValue(workspaceNoteProposalBuilder().build())
    const safeTx = createMockSafeTransaction({ to: faker.finance.ethereumAddress(), data: '0x' })

    const { getByTestId } = render(safeTx)
    fireEvent.click(getByTestId('combo-submit-batching'))

    await waitFor(() => {
      expect(setTxFlow).toHaveBeenCalledWith(undefined)
    })
    expect(selectNoteNotBatchedWarnings()).toEqual([
      expect.objectContaining({
        variant: 'warning',
        message: 'The transaction note was not added to the batch. Write it when you confirm the batch.',
      }),
    ])
  })

  it('does not warn when no Workspace note is written', async () => {
    const safeTx = createMockSafeTransaction({ to: faker.finance.ethereumAddress(), data: '0x' })

    const { getByTestId } = render(safeTx)
    fireEvent.click(getByTestId('combo-submit-batching'))

    await waitFor(() => {
      expect(setTxFlow).toHaveBeenCalledWith(undefined)
    })
    expect(selectNoteNotBatchedWarnings()).toEqual([])
  })

  it('labels the batch tracking event with the previewed transaction type', async () => {
    const txPreview: TransactionPreview = { txInfo: txInfoBuilder().build(), txData: txDataBuilder().build() }
    const safeTx = createMockSafeTransaction({ to: faker.finance.ethereumAddress(), data: '0x' })

    const { getByTestId } = render(safeTx, {}, txPreview)
    fireEvent.click(getByTestId('combo-submit-batching'))

    await waitFor(() => {
      expect(trackEvent).toHaveBeenCalledWith({ ...BATCH_EVENTS.BATCH_TX_APPENDED, label: txPreview.txInfo.type })
    })
  })

  it('shows a submit error when the transaction cannot be decoded', async () => {
    const malformedMultiSend = `${Multi_send__factory.createInterface().getFunction('multiSend').selector}00`
    const safeTx = createMockSafeTransaction({ to: faker.finance.ethereumAddress(), data: malformedMultiSend })

    const { getByTestId } = render(safeTx)
    fireEvent.click(getByTestId('combo-submit-batching'))

    await waitFor(() => {
      expect(setSubmitError).toHaveBeenCalledWith(expect.any(Error))
    })
    expect(setIsSubmitLoading).toHaveBeenLastCalledWith(false)
    expect(setTxFlow).not.toHaveBeenCalled()
    expect(selectAllBatchItems()).toEqual([])
  })
})
