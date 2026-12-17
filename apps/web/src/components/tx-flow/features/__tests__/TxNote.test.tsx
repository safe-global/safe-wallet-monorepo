import { faker } from '@faker-js/faker'
import { useState, type PropsWithChildren } from 'react'
import { fireEvent, render, renderHook, screen } from '@/tests/test-utils'
import { SlotProvider, SlotName } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import { useSlotIds } from '@/components/tx-flow/slots/hooks/useSlotIds'
import { TxFlowContext, initialContext, type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'
import { transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { workspaceNoteBuilder } from '@/tests/builders/workspaceNote'
import WorkspaceNoteDraftProvider from '@/features/tx-notes/public/components/WorkspaceNoteDraftProvider'
import { useWorkspaceNoteDraft } from '@/features/tx-notes/public/hooks/useWorkspaceNoteDraft'
import TxNoteSlot, { _TxNote as TxNote } from '../TxNote'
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

const DraftProbe = () => {
  const { getDraft } = useWorkspaceNoteDraft()
  const [draft, setDraft] = useState<string>()
  return <button onClick={() => setDraft(getDraft())}>{draft ?? 'Read draft'}</button>
}

describe('TxNote in the tx flow', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseHasFeature.mockReturnValue(true)
    mockUseWorkspaceNote.mockReturnValue({ note: undefined, noteRef: undefined })
    mockUseIsCounterfactualSafe.mockReturnValue(false)
  })

  const renderTxNote = () =>
    render(
      <TxFlowContext.Provider value={{ ...initialContext, isCreation: true }}>
        <WorkspaceNoteDraftProvider>
          <TxNote />
          <DraftProbe />
        </WorkspaceNoteDraftProvider>
      </TxFlowContext.Provider>,
    )

  it('keeps a Workspace note for the proposal', () => {
    const note = faker.lorem.sentence()
    renderTxNote()

    fireEvent.change(screen.getByLabelText('Note'), { target: { value: note } })
    fireEvent.click(screen.getByRole('button', { name: 'Read draft' }))

    expect(screen.getByRole('button', { name: note })).toBeInTheDocument()
  })

  describe('slot registration', () => {
    const renderSlotIds = (context: Partial<TxFlowContextType>) =>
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

    it('registers when a proposer who is not an owner creates a transaction', () => {
      expect(renderSlotIds({ isCreation: true, isProposing: true })).toContain('txNote')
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

    it('does not register when a transaction is created with WORKSPACE_NOTES off, as CGW rejects public notes', () => {
      mockUseHasFeature.mockReturnValue(false)

      expect(renderSlotIds({ isCreation: true })).not.toContain('txNote')
    })

    it('does not register for an existing transaction without a note', () => {
      const txDetails = transactionDetailsBuilder().with({ note: null }).build()

      expect(renderSlotIds({ isCreation: false, txDetails })).not.toContain('txNote')
    })
  })
})
