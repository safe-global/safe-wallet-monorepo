import type { ReactElement, ReactNode } from 'react'
import Link from 'next/link'
import type { LinkProps } from 'next/link'
import { Globe, Info, Trash2, Users } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@safe-global/views/components/ui/alert-dialog'
import { Button } from '@safe-global/views/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { cn } from '@safe-global/views/utils/cn'
import { formatNoteDate } from '@safe-global/views/features/tx-notes/formatNoteDate'

export type NoteBlockViewProps = {
  /** `workspace`: Workspace members only. `hidden`: the plan no longer includes notes. `public`: anyone can read it */
  variant: 'workspace' | 'hidden' | 'public'
  text?: string
  /** Who wrote it: a member's name, or the proposer's address for a public note */
  author?: ReactNode
  createdAt?: number
  /** Until when the author can delete the note. With `onDelete`, shows Delete while there is time left. */
  deleteUntil?: number
  onDelete?: () => void
  /** Where "Upgrade to Pro" goes on a hidden note */
  upgradeHref?: LinkProps['href']
  onUpgradeClick?: () => void
  className?: string
  /** The current time in ms, for the delete countdown */
  now: number
}

const LABELS = {
  workspace: { icon: Users, title: 'Transaction note', scope: 'Members only · Off-chain' },
  hidden: { icon: Users, title: 'Transaction note', scope: 'Off-chain' },
  public: { icon: Globe, title: 'Public note', scope: 'Visible to anyone' },
}

const HINTS = {
  workspace:
    'A Safe Pro note. Only members of your Workspace can read it. It is not part of the transaction and Safe does not verify it.',
  hidden:
    'Notes are now private and part of Safe Pro, for Safes in a Workspace. Public notes already written stay readable. Your Workspace keeps this one: members can read it again on Safe Pro.',
  public: 'Stored with the transaction. Anyone who looks up this transaction can read it.',
}

const MINUTE_MS = 60 * 1000

const DeleteNote = ({
  deleteUntil,
  now,
  onDelete,
}: {
  deleteUntil: number
  now: number
  onDelete: () => void
}): ReactElement | null => {
  const msLeft = deleteUntil - now
  if (msLeft <= 0) return null

  return (
    <span data-testid="tx-note-delete" className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
      {Math.ceil(msLeft / MINUTE_MS)} min left to delete
      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="outline" size="2xs" />}>
          <Trash2 aria-hidden />
          Delete
        </AlertDialogTrigger>
        {/* Above the tx flow dialog, where the confirm screen shows this block */}
        <AlertDialogContent size="sm" className="z-[var(--z-nested-overlay)]">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this note?</AlertDialogTitle>
            <AlertDialogDescription>
              It is removed for everyone in your Workspace. You cannot restore it or write a new one for this
              transaction.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep note</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={onDelete}>
              Delete note
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </span>
  )
}

/** A transaction's note, set apart from the transaction data so it never reads as something Safe checked */
const NoteBlockView = ({
  variant,
  text,
  author,
  createdAt,
  deleteUntil,
  onDelete,
  upgradeHref,
  onUpgradeClick,
  className,
  now,
}: NoteBlockViewProps): ReactElement => {
  const { icon: Icon, title, scope } = LABELS[variant]

  return (
    <div
      data-testid="tx-note-block"
      data-variant={variant}
      className={cn('flex min-w-0 flex-col gap-2 rounded-lg bg-[var(--color-background-main)] p-4', className)}
    >
      <div className="flex items-center justify-between gap-3">
        <span data-testid="tx-note-label" className="shrink-0 text-sm font-semibold">
          {title}
        </span>
        <Tooltip>
          <TooltipTrigger
            data-testid="tx-note-scope"
            render={
              <span
                tabIndex={0}
                className="flex items-center gap-1 rounded-sm text-right text-xs text-muted-foreground"
              />
            }
          >
            {scope}
            <Info aria-hidden className="size-3 shrink-0" />
          </TooltipTrigger>
          <TooltipContent className="max-w-64">{HINTS[variant]}</TooltipContent>
        </Tooltip>
      </div>

      {variant === 'hidden' ? (
        <p data-testid="tx-note-hidden" className="text-sm leading-relaxed text-muted-foreground">
          Note hidden.{' '}
          {upgradeHref ? (
            <Link
              href={upgradeHref}
              onClick={onUpgradeClick}
              className="font-medium text-foreground underline underline-offset-2"
            >
              Upgrade to Pro
            </Link>
          ) : (
            'Upgrade to Pro'
          )}{' '}
          to read.
        </p>
      ) : (
        <>
          {/* Plain text: a link in a note is never clickable */}
          <p data-testid="tx-note" className="text-sm leading-relaxed whitespace-pre-wrap break-words">
            {text}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            {(author || createdAt !== undefined) && (
              <p className="flex min-w-0 flex-wrap items-center gap-1 text-xs text-muted-foreground">
                <Icon aria-hidden className="size-3 shrink-0" />
                {author && (
                  <>
                    By
                    <span data-testid="note-creator" className="flex min-w-0 items-center">
                      {author}
                    </span>
                  </>
                )}
                {author && createdAt !== undefined && <span aria-hidden="true">·</span>}
                {createdAt !== undefined && formatNoteDate(createdAt)}
              </p>
            )}
            {onDelete && deleteUntil !== undefined && (
              <DeleteNote deleteUntil={deleteUntil} now={now} onDelete={onDelete} />
            )}
          </div>
        </>
      )}
    </div>
  )
}

export default NoteBlockView
