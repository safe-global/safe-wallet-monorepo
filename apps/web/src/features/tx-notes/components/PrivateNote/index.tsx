import type { ReactElement, ReactNode } from 'react'
import Link from 'next/link'
import type { LinkProps } from 'next/link'
import { format } from 'date-fns'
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
import useNow from '@/hooks/useNow'

type PrivateNoteProps = {
  /**
   * - `private`: a Workspace member's note, readable by the Workspace only
   * - `hidden`: a note exists but the Workspace's plan no longer includes notes
   * - `public`: a note stored with the transaction, readable by anyone
   */
  variant: 'private' | 'hidden' | 'public'
  text?: string
  /** Who wrote it: a member's name, or the proposer's address for a public note */
  author?: ReactNode
  createdAt?: number
  /** Until when the author can delete the note. With `onDelete`, shows Delete while there is time left. */
  deleteUntil?: number
  onDelete?: () => void
  /** Where "Upgrade to Pro" goes on a hidden note */
  upgradeHref?: LinkProps['href']
  className?: string
}

const LABELS = {
  private: { icon: Users, title: 'Workspace note', scope: 'Members only · Off-chain' },
  hidden: { icon: Users, title: 'Workspace note', scope: 'Off-chain' },
  public: { icon: Globe, title: 'Public note', scope: 'Visible to anyone' },
}

const HINTS = {
  private:
    'Written by a member of your Workspace. Only members can read it. It is not part of the transaction and Safe does not verify it.',
  hidden: 'Your Workspace keeps this note. Members can read it again on Safe Pro.',
  public: 'Stored with the transaction. Anyone who looks up this transaction can read it.',
}

const MINUTE_MS = 60 * 1000

/** "11 Nov, 09:40", as in the Workspace queue */
export const formatNoteDate = (timestamp: number): string => format(timestamp, 'd MMM, HH:mm')

const DeleteNote = ({ deleteUntil, onDelete }: { deleteUntil: number; onDelete: () => void }): ReactElement | null => {
  const msLeft = deleteUntil - useNow()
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

/**
 * The note on a transaction, where a signer reads it in the Safe: transaction details and the confirm screen. Set
 * apart from the transaction data and labelled, so it never reads as something Safe checked.
 */
const PrivateNote = ({
  variant,
  text,
  author,
  createdAt,
  deleteUntil,
  onDelete,
  upgradeHref,
  className,
}: PrivateNoteProps): ReactElement => {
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
            <Link href={upgradeHref} className="font-medium text-foreground underline underline-offset-2">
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
            {onDelete && deleteUntil !== undefined && <DeleteNote deleteUntil={deleteUntil} onDelete={onDelete} />}
          </div>
        </>
      )}
    </div>
  )
}

export default PrivateNote
