import type { ReactElement } from 'react'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { useHasFeature } from '@/hooks/useChains'
import TxNote from '../TxNote'
import WorkspaceNoteInput from '../WorkspaceNoteInput'
import PublicNoteInput from '../PublicNoteInput'
import { useWorkspaceNoteAccess } from '../../hooks/useWorkspaceNoteAccess'
import { useWorkspaceNote } from '../../public/hooks/useWorkspaceNote'
import { useWorkspaceNoteDraft } from '../../public/hooks/useWorkspaceNoteDraft'

const WorkspaceNoteField = ({ onChange }: { onChange: (note: string) => void }): ReactElement | null => {
  const accessState = useWorkspaceNoteAccess()
  const { getDraft } = useWorkspaceNoteDraft()
  if (!accessState) return null

  return (
    <div className="pt-6">
      <WorkspaceNoteInput onChange={onChange} accessState={accessState} defaultValue={getDraft()} />
    </div>
  )
}

export default function TxNoteForm({
  isCreation,
  onChange,
  txDetails,
}: {
  isCreation: boolean
  txDetails?: TransactionDetails
  onChange: (note: string) => void
}) {
  const isWorkspaceNotes = useHasFeature(FEATURES.WORKSPACE_NOTES) === true
  const { note: workspaceNote } = useWorkspaceNote(txDetails)

  if (!isCreation && !txDetails?.note && !workspaceNote) return null

  if (!isCreation) {
    return (
      <div className="pt-6">
        <TxNote txDetails={txDetails} />
      </div>
    )
  }

  if (isWorkspaceNotes) return <WorkspaceNoteField onChange={onChange} />

  return (
    <div className="pt-6">
      <PublicNoteInput onChange={onChange} />
    </div>
  )
}
