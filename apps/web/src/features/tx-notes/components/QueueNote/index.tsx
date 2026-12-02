import { useRef, type ReactElement } from 'react'
import Link, { type LinkProps } from 'next/link'
import { LockKeyhole, MessageSquareText } from 'lucide-react'
import type { WorkspaceNoteDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { ICON_STROKE } from '@safe-global/views/components/common/iconStroke'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { formatNoteDate } from '../PrivateNote'
import { getNoteAuthor, getNoteCreatedAt, getPlansHref } from '../../utils'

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
  const icon = useRef<SVGSVGElement>(null)
  if (!note) return null

  const subject = nonce === undefined ? 'this transaction' : `transaction ${nonce}`

  if (note.hidden) {
    return (
      <Tooltip>
        <TooltipTrigger
          data-testid="queue-note"
          aria-label={`Hidden note for ${subject}. Upgrade to Pro to read.`}
          className="flex w-fit shrink-0 items-center rounded-sm text-muted-foreground hover:text-foreground"
          render={<Link href={getPlansHref(spaceId)} />}
        >
          <LockKeyhole className="size-4" strokeWidth={ICON_STROKE} aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent className="max-w-sm whitespace-normal">
          <p className="font-medium">Workspace note hidden</p>
          <p className="mt-1 leading-relaxed">Upgrade to Pro to read.</p>
        </TooltipContent>
      </Tooltip>
    )
  }

  const text = note.text ?? ''
  const createdAt = getNoteCreatedAt(note)
  const byline = [getNoteAuthor(note), createdAt === undefined ? undefined : formatNoteDate(createdAt)]
    .filter(Boolean)
    .join(' · ')

  return (
    <Tooltip>
      <TooltipTrigger
        data-testid="queue-note"
        aria-label={showText ? `Note for ${subject}: ${text}` : `Note for ${subject}`}
        className={
          showText
            ? 'flex items-start gap-2 rounded-sm text-left'
            : 'flex w-fit shrink-0 items-center rounded-sm text-muted-foreground hover:text-foreground'
        }
        render={href ? <Link href={href} /> : undefined}
      >
        <MessageSquareText
          ref={icon}
          className={showText ? 'mt-0.5 size-4 shrink-0 text-muted-foreground' : 'size-4'}
          strokeWidth={ICON_STROKE}
          aria-hidden="true"
        />
        {showText && <span className="line-clamp-2 text-sm break-words">{text}</span>}
      </TooltipTrigger>
      {/* Points at the icon, not the middle of the note text */}
      <TooltipContent anchor={icon} className="max-w-sm whitespace-normal">
        <p className="font-medium">Workspace note · off-chain</p>
        <p className="mt-1 leading-relaxed whitespace-pre-wrap break-words">{text}</p>
        {byline && <p className="mt-1 text-background/70">{byline}</p>}
      </TooltipContent>
    </Tooltip>
  )
}

export default QueueNote
