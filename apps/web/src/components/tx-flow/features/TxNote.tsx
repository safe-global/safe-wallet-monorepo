import type { ReactElement } from 'react'
import { useCallback, useContext } from 'react'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { TxFlowContext } from '@/components/tx-flow/TxFlowProvider'
import { useHasFeature } from '@/hooks/useChains'
import TxNoteForm from '@/features/tx-notes/public/components/TxNoteForm'
import { encodeTxNote } from '@/features/tx-notes/public/utils/encodeTxNote'
import { useWorkspaceNote } from '@/features/tx-notes/public/hooks/useWorkspaceNote'
import { useWorkspaceNoteDraft } from '@/features/tx-notes/public/hooks/useWorkspaceNoteDraft'
import { SlotName } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import { withSlot } from '@/components/tx-flow/slots/withSlot'
import useIsCounterfactualSafe from '@/features/counterfactual/public/hooks/useIsCounterfactualSafe'

const TxNote = (): ReactElement => {
  const { txOrigin, setTxOrigin } = useContext(SafeTxContext)
  const { txDetails, isCreation } = useContext(TxFlowContext)
  const isWorkspaceNotes = useHasFeature(FEATURES.WORKSPACE_NOTES) === true
  const { setDraft } = useWorkspaceNoteDraft()

  // A Workspace note goes to CGW with the proposal; a public note is written into the transaction's origin
  const onPublicNoteChange = useCallback(
    (note: string) => {
      setTxOrigin(encodeTxNote(note, txOrigin))
    },
    [setTxOrigin, txOrigin],
  )

  return (
    <TxNoteForm
      isCreation={isCreation}
      onChange={isWorkspaceNotes ? setDraft : onPublicNoteChange}
      txDetails={txDetails}
    />
  )
}

const useShouldRegisterSlot = () => {
  const { txDetails, isCreation } = useContext(TxFlowContext)
  const { note: workspaceNote } = useWorkspaceNote(txDetails)
  const isWorkspaceNotes = useHasFeature(FEATURES.WORKSPACE_NOTES) === true
  const isCounterfactualSafe = useIsCounterfactualSafe()

  // An undeployed Safe deploys and executes without a proposal, so a Workspace note has nowhere to go
  const canWriteNote = isCreation && !(isWorkspaceNotes && isCounterfactualSafe)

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
