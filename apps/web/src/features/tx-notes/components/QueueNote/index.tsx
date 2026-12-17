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
  /** The public note stored with the transaction */
  publicNote?: string | null
  spaceId: string | null
  nonce?: number
  /** The transaction's page, where the note is shown in full */
  href?: LinkProps['href']
  /** Extra-wide tables: the note's text beside the icon, cut at two lines */
  showText?: boolean
}

/** A transaction's notes in the Workspace queue: an icon in the Note column, the notes in its tooltip */
const QueueNote = ({
  note,
  publicNote,
  spaceId,
  nonce,
  href,
  showText = false,
}: QueueNoteProps): ReactElement | null => {
  const plansHref = getPlansHref(spaceId)

  if (!note) {
    if (!publicNote) return null
    return (
      <QueueNoteView
        variant="public"
        text={publicNote}
        plansHref={plansHref}
        nonce={nonce}
        href={href}
        showText={showText}
      />
    )
  }

  return (
    <QueueNoteView
      variant={note.hidden ? 'hidden' : 'workspace'}
      text={note.text ?? ''}
      author={getNoteAuthor(note)}
      createdAt={getNoteCreatedAt(note)}
      publicNote={publicNote ?? undefined}
      plansHref={plansHref}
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
