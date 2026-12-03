import { faker } from '@faker-js/faker'
import { useState, type PropsWithChildren } from 'react'
import { fireEvent, render, renderHook, screen } from '@/tests/test-utils'
import { SlotProvider, SlotName } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSlotIds } from '@/components/tx-flow/slots/hooks/useSlotIds'
import { TxFlowContext, initialContext } from '@/components/tx-flow/TxFlowProvider'
import { transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { workspaceNoteBuilder } from '@/tests/builders/workspaceNote'
import WorkspaceNoteDraftProvider from '@/features/tx-notes/public/components/WorkspaceNoteDraftProvider'
import { useWorkspaceNoteDraft } from '@/features/tx-notes/public/hooks/useWorkspaceNoteDraft'
import { encodeTxNote } from '@/features/tx-notes/public/utils/encodeTxNote'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import TxNoteSlot, { TxNote } from '../TxNote'
import * as useChainsHooks from '@/hooks/useChains'

jest.mock('@/features/tx-notes/public/hooks/useWorkspaceNote', () => ({ useWorkspaceNote: jest.fn() }))
jest.mock('@/features/counterfactual/public/hooks/useIsCounterfactualSafe', () => ({
  __esModule: true,
  default: jest.fn(),
}))
jest.mock('@/features/tx-notes/public/components/TxNoteForm', () => ({
  __esModule: true,
  default: ({ onChange }: { onChange: (note: string) => void }) => (
    <input aria-label="Note" onChange={(event) => onChange(event.target.value)} />
  ),
}))

const mockUseHasFeature = jest.spyOn(useChainsHooks, 'useHasFeature')
const mockUseWorkspaceNote = jest.requireMock('@/features/tx-notes/public/hooks/useWorkspaceNote')
  .useWorkspaceNote as jest.Mock
const mockUseIsCounterfactualSafe = jest.requireMock('@/features/counterfactual/public/hooks/useIsCounterfactualSafe')
  .default as jest.Mock

// Reads the draft the way the signing step does: when it proposes, not on render
const DraftProbe = () => {
  const { getDraft } = useWorkspaceNoteDraft()
  const [draft, setDraft] = useState<string>()
  return <button onClick={() => setDraft(getDraft())}>{draft ?? 'Read draft'}</button>
}

describe('TxNote in the tx flow', () => {
  const setTxOrigin = jest.fn()
  const txOrigin = JSON.stringify({ url: faker.internet.url() })

  beforeEach(() => {
    jest.clearAllMocks()
    mockUseHasFeature.mockReturnValue(true)
    mockUseWorkspaceNote.mockReturnValue({ note: undefined, noteRef: undefined })
    mockUseIsCounterfactualSafe.mockReturnValue(false)
  })

  const renderTxNote = () =>
    render(
      <SafeTxContext.Provider value={{ txOrigin, setTxOrigin } as never}>
        <TxFlowContext.Provider value={{ ...initialContext, isCreation: true }}>
          <WorkspaceNoteDraftProvider>
            <TxNote />
            <DraftProbe />
          </WorkspaceNoteDraftProvider>
        </TxFlowContext.Provider>
      </SafeTxContext.Provider>,
    )

  it('keeps a Workspace note for the proposal, out of the transaction origin', () => {
    const note = faker.lorem.sentence()
    renderTxNote()

    fireEvent.change(screen.getByLabelText('Note'), { target: { value: note } })
    fireEvent.click(screen.getByRole('button', { name: 'Read draft' }))

    expect(screen.getByRole('button', { name: note })).toBeInTheDocument()
    expect(setTxOrigin).not.toHaveBeenCalled()
  })

  it('writes a public note into the transaction origin with WORKSPACE_NOTES off', () => {
    mockUseHasFeature.mockReturnValue(false)
    const note = faker.lorem.sentence()
    renderTxNote()

    fireEvent.change(screen.getByLabelText('Note'), { target: { value: note } })

    expect(setTxOrigin).toHaveBeenCalledWith(encodeTxNote(note, txOrigin))
  })

  describe('slot registration', () => {
    const renderSlotIds = (context: { isCreation: boolean; txDetails?: TransactionDetails }) =>
      renderHook(() => useSlotIds(SlotName.Main), {
        wrapper: ({ children }: PropsWithChildren) => (
          <TxFlowContext.Provider value={{ ...initialContext, ...context }}>
            <SlotProvider>
              <TxNoteSlot />
              {children}
            </SlotProvider>
          </TxFlowContext.Provider>
        ),
      }).result.current

    it('registers when a transaction is created', () => {
      expect(renderSlotIds({ isCreation: true })).toContain('txNote')
    })

    it('registers for an existing transaction with a Workspace note', () => {
      mockUseWorkspaceNote.mockReturnValue({ note: workspaceNoteBuilder().build(), noteRef: undefined })

      const txDetails = transactionDetailsBuilder().with({ note: null }).build()

      expect(renderSlotIds({ isCreation: false, txDetails })).toContain('txNote')
    })

    it('registers for an existing transaction with a public note', () => {
      const txDetails = transactionDetailsBuilder().with({ note: faker.lorem.sentence() }).build()

      expect(renderSlotIds({ isCreation: false, txDetails })).toContain('txNote')
    })

    it('does not register when an undeployed Safe creates a transaction, as nothing is proposed', () => {
      mockUseIsCounterfactualSafe.mockReturnValue(true)

      expect(renderSlotIds({ isCreation: true })).not.toContain('txNote')
    })

    it('keeps the public note when an undeployed Safe creates a transaction with WORKSPACE_NOTES off', () => {
      mockUseHasFeature.mockReturnValue(false)
      mockUseIsCounterfactualSafe.mockReturnValue(true)

      expect(renderSlotIds({ isCreation: true })).toContain('txNote')
    })

    it('does not register for an existing transaction without a note', () => {
      const txDetails = transactionDetailsBuilder().with({ note: null }).build()

      expect(renderSlotIds({ isCreation: false, txDetails })).not.toContain('txNote')
    })
  })
})
