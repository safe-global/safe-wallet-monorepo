import type { ReactElement } from 'react'
import { LockKeyhole } from 'lucide-react'
import type { QueueTxNote, SectionsState } from '../../types'
import { PanelSection } from '../Panel/Panel'
import { useSectionOpen } from '../Panel/useSectionOpen'

const NoteSection = ({ note, sections }: { note?: QueueTxNote; sections: SectionsState }): ReactElement | null => {
  const section = useSectionOpen(sections, true)
  if (!note) {
    return null
  }
  const byline = [note.author && `By ${note.author}`, note.date].filter(Boolean).join(' · ')
  return (
    <PanelSection title="Note" rightNode="Off-chain" {...section}>
      <div className="flex flex-col gap-2">
        <p className="text-sm leading-relaxed break-words whitespace-pre-line">{note.text}</p>
        {byline && (
          <p className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
            <LockKeyhole className="size-3" aria-hidden="true" />
            {byline}
          </p>
        )}
      </div>
    </PanelSection>
  )
}

export default NoteSection
