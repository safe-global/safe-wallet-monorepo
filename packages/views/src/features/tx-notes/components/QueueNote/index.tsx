import { useRef, type ReactElement } from 'react'
import Link, { type LinkProps } from 'next/link'
import { LockKeyhole, MessageSquareText } from 'lucide-react'
import { ICON_STROKE } from '@safe-global/views/components/common/iconStroke'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { formatNoteDate } from '@safe-global/views/features/tx-notes/formatNoteDate'

export type QueueNoteViewProps = {
  /** `public`: the transaction has only a public note, passed as `text` */
  variant: 'workspace' | 'hidden' | 'public'
  text?: string
  author?: string
  createdAt?: number
  /** The public note stored with the transaction, under the Workspace's note */
  publicNote?: string
  /** Where the lock icon of a hidden note goes */
  plansHref: LinkProps['href']
  onUpgradeClick?: () => void
  nonce?: number
  /** The transaction's page, where the note is shown in full */
  href?: LinkProps['href']
  /** Extra-wide tables: the note's text beside the icon, cut at two lines */
  showText?: boolean
}

const NoteLines = ({ title, text, byline }: { title: string; text: string; byline?: string }): ReactElement => (
  <div>
    <p className="font-medium">{title}</p>
    <p className="mt-1 leading-relaxed whitespace-pre-wrap break-words">{text}</p>
    {byline && <p className="mt-1 text-background/70">{byline}</p>}
  </div>
)

const PublicNoteLines = ({ text }: { text?: string }): ReactElement | null =>
  text ? <NoteLines title="Public note" text={text} /> : null

/** A transaction's notes in the Workspace queue: an icon in the Note column, the notes in its tooltip */
const QueueNoteView = ({
  variant,
  text = '',
  author,
  createdAt,
  publicNote,
  plansHref,
  onUpgradeClick,
  nonce,
  href,
  showText = false,
}: QueueNoteViewProps): ReactElement => {
  const icon = useRef<SVGSVGElement>(null)
  const subject = nonce === undefined ? 'this transaction' : `transaction ${nonce}`

  if (variant === 'hidden') {
    return (
      <Tooltip>
        <TooltipTrigger
          data-testid="queue-note"
          aria-label={`Hidden note for ${subject}. Upgrade to Pro to read.`}
          className="flex w-fit shrink-0 items-center rounded-sm text-muted-foreground hover:text-foreground"
          render={<Link href={plansHref} />}
          onClick={onUpgradeClick}
        >
          <LockKeyhole className="size-4" strokeWidth={ICON_STROKE} aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent className="flex max-w-sm flex-col gap-3 whitespace-normal">
          <NoteLines title="Private Workspace note hidden" text="Upgrade to Pro to read." />
          <PublicNoteLines text={publicNote} />
        </TooltipContent>
      </Tooltip>
    )
  }

  const date = createdAt === undefined ? undefined : formatNoteDate(createdAt)
  const byline = [author && `By ${author}`, date].filter(Boolean).join(' · ')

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
      <TooltipContent anchor={icon} className="flex max-w-sm flex-col gap-3 whitespace-normal">
        {variant === 'public' ? (
          <PublicNoteLines text={text} />
        ) : (
          <>
            <NoteLines title="Private Workspace note" text={text} byline={byline || undefined} />
            <PublicNoteLines text={publicNote} />
          </>
        )}
      </TooltipContent>
    </Tooltip>
  )
}

export default QueueNoteView
