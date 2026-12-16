import type { ReactElement } from 'react'
import type { WorkspaceNoteDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { UpgradeLocation } from '@/services/analytics/mixpanel-events'
import { useTrackOnce } from '@/services/analytics/useTrackOnce'
import NoteBlock from '../NoteBlock'
import { useDeleteWorkspaceNote } from '../../hooks/useDeleteWorkspaceNote'
import { getNoteAuthor, getNoteCreatedAt, getPlansHref, notesUpgradePrompt } from '../../utils'
import { WORKSPACE_NOTE_DELETE_WINDOW_MS } from '../../constants'
import { trackNotesUpgradeClick } from '../../services/noteTracking'

type QueueDrawerNoteProps = {
  /** The note CGW returns with the queue item */
  note: WorkspaceNoteDto
  spaceId: string | null
}

/** A pending transaction's Transaction note in the queue drawer, as the transaction page shows it */
const QueueDrawerNote = ({ note, spaceId }: QueueDrawerNoteProps): ReactElement => {
  const deleteNote = useDeleteWorkspaceNote()
  const prompt = notesUpgradePrompt(UpgradeLocation.QUEUE_DRAWER_NOTE, note.chainId, false)
  useTrackOnce(SAFE_PRO_EVENTS.UPGRADE_PROMPT_VIEWED, prompt, note.hidden)

  if (note.hidden) {
    return (
      <NoteBlock
        variant="hidden"
        upgradeHref={getPlansHref(spaceId)}
        onUpgradeClick={() => trackNotesUpgradeClick(prompt)}
      />
    )
  }

  const createdAt = getNoteCreatedAt(note)
  const canDelete = note.isMine && !!spaceId && createdAt !== undefined

  return (
    <NoteBlock
      variant="workspace"
      text={note.text ?? ''}
      author={getNoteAuthor(note)}
      createdAt={createdAt}
      deleteUntil={canDelete ? createdAt + WORKSPACE_NOTE_DELETE_WINDOW_MS : undefined}
      onDelete={
        canDelete ? () => deleteNote({ spaceId, chainId: note.chainId, safeTxHash: note.safeTxHash }) : undefined
      }
    />
  )
}

export default QueueDrawerNote
