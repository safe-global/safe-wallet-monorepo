import type { ReactElement } from 'react'
import NextLink, { type LinkProps } from 'next/link'
import { Link } from '@safe-global/views/components/ui/link'
import {
  QUEUED_CHANGE_NOTE,
  QUEUED_EXPIRED_CHANGE_NOTE,
  VIEW_TRANSACTION_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'

export type QueuedChangeNoteProps = {
  /** The page of the queued transaction. */
  href: LinkProps['href']
  /** The transaction can no longer be executed. */
  isExpired: boolean
}

const QueuedChangeNote = ({ href, isExpired }: QueuedChangeNoteProps): ReactElement => (
  <span data-testid="queued-change-note">
    {isExpired ? QUEUED_EXPIRED_CHANGE_NOTE : QUEUED_CHANGE_NOTE}{' '}
    <Link render={<NextLink href={href} />} variant="inherit" className="underline">
      {VIEW_TRANSACTION_LABEL}
    </Link>
  </span>
)

export default QueuedChangeNote
