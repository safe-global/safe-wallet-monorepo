import type { ReactElement } from 'react'
import NoteBlockView, { type NoteBlockViewProps } from '@safe-global/views/features/tx-notes/components/NoteBlock'
import useNow from '@/hooks/useNow'

type NoteBlockProps = Omit<NoteBlockViewProps, 'now'>

/** A transaction's note, set apart from the transaction data so it never reads as something Safe checked */
const NoteBlock = (props: NoteBlockProps): ReactElement => {
  const now = useNow(Boolean(props.onDelete && props.deleteUntil !== undefined))
  return <NoteBlockView {...props} now={now} />
}

export default NoteBlock
