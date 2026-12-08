import type { ReactElement } from 'react'
import { useContext } from 'react'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { TxFlowContext } from '@/components/tx-flow/TxFlowProvider'
import { useHasFeature } from '@/hooks/useChains'
import TxNoteForm from '@/features/tx-notes/public/components/TxNoteForm'
import { useWorkspaceNote } from '@/features/tx-notes/public/hooks/useWorkspaceNote'
import { useWorkspaceNoteDraft } from '@/features/tx-notes/public/hooks/useWorkspaceNoteDraft'
import { SlotName } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import { withSlot } from '@/components/tx-flow/slots/withSlot'
import useIsCounterfactualSafe from '@/features/counterfactual/public/hooks/useIsCounterfactualSafe'

const TxNote = (): ReactElement => {
  const { txDetails, isCreation } = useContext(TxFlowContext)
  const { setDraft } = useWorkspaceNoteDraft()

  return <TxNoteForm isCreation={isCreation} onChange={setDraft} txDetails={txDetails} />
}

const useShouldRegisterSlot = () => {
  const { txDetails, isCreation } = useContext(TxFlowContext)
  const { note: workspaceNote } = useWorkspaceNote(txDetails)
  const isWorkspaceNotes = useHasFeature(FEATURES.WORKSPACE_NOTES) === true
  const isCounterfactualSafe = useIsCounterfactualSafe()

  // CGW rejects public notes, and an undeployed Safe deploys and executes without a proposal for a Workspace note
  const canWriteNote = isCreation && isWorkspaceNotes && !isCounterfactualSafe

  return canWriteNote || !!txDetails?.note || !!workspaceNote
}

const TxNoteSlot = withSlot({
  Component: TxNote,
  slotName: SlotName.Main,
  id: 'txNote',
  useSlotCondition: useShouldRegisterSlot,
})

export { TxNote as _TxNote }

export default TxNoteSlot
