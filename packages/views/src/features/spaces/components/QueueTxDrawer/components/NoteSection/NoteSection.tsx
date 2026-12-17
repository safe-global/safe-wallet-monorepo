import type { ReactElement, ReactNode } from 'react'
import NoteBlockView from '@safe-global/views/features/tx-notes/components/NoteBlock'
import type { QueueTxNote, SectionsState } from '../../types'
import { PanelSection } from '../Panel/Panel'
import { useSectionOpen } from '../Panel/useSectionOpen'

type NoteSectionProps = {
  /** The public note stored with the transaction */
  note?: QueueTxNote
  /** The Workspace's Transaction note, as the transaction page shows it */
  transactionNote?: ReactNode
  sections: SectionsState
}

/** The transaction's notes, in the transaction page's order: the Transaction note, then the public note */
const NoteSection = ({ note, transactionNote, sections }: NoteSectionProps): ReactElement | null => {
  const section = useSectionOpen(sections, true)
  if (!note && !transactionNote) return null
  return (
    <PanelSection title="Notes" {...section}>
      <div className="flex flex-col gap-2">
        {transactionNote}
        {note && <NoteBlockView variant="public" text={note.text} author={note.author} now={0} />}
      </div>
    </PanelSection>
  )
}

export default NoteSection
