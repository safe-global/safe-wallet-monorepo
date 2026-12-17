import type { ReactElement } from 'react'
import type { LinkProps } from 'next/link'
import type { WorkspaceNoteDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import QueueNoteView from '@safe-global/views/features/tx-notes/components/QueueNote'
import { UpgradeLocation } from '@/services/analytics/mixpanel-events'
import { getNoteAuthor, getNoteCreatedAt, getPlansHref, notesUpgradePrompt } from '../../utils'
import { trackNotesUpgradeClick } from '../../services/noteTracking'

type QueueNoteProps = {
  /** The note CGW returns with the queue item */
  note: WorkspaceNoteDto | null | undefined
  spaceId: string | null
  nonce?: number
  /** The transaction's page, where the note is shown in full */
  href?: LinkProps['href']
  /** Extra-wide tables: the note's text beside the icon, cut at two lines */
  showText?: boolean
}

/** A transaction's Workspace note in the Workspace queue: an icon in the Note column, the note in its tooltip */
const QueueNote = ({ note, spaceId, nonce, href, showText = false }: QueueNoteProps): ReactElement | null => {
  if (!note) {
    return null
  }

  return (
    <QueueNoteView
      variant={note.hidden ? 'hidden' : 'workspace'}
      text={note.text ?? ''}
      author={getNoteAuthor(note)}
      createdAt={getNoteCreatedAt(note)}
      plansHref={getPlansHref(spaceId)}
      onUpgradeClick={() =>
        trackNotesUpgradeClick(notesUpgradePrompt(UpgradeLocation.WORKSPACE_QUEUE_NOTE, note.chainId, false))
      }
      nonce={nonce}
      href={href}
      showText={showText}
    />
  )
}

export default QueueNote
