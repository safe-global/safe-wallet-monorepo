import type { ReactElement } from 'react'
import NextLink, { type LinkProps } from 'next/link'
import { Link } from '@safe-global/views/components/ui/link'
import { VIEW_TRANSACTION_LABEL } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'

/** To the row that shows the transaction, or to the page that lists it. */
export type ChangeBlockLink = { onClick: () => void } | { href: LinkProps['href'] }

export type ChangeBlockNoteProps = {
  text?: string
  link?: ChangeBlockLink
}

/** Why the allowlist can't be changed now, with the way to the transaction that is in the way. */
const ChangeBlockNote = ({ text, link }: ChangeBlockNoteProps): ReactElement => (
  <span data-testid="change-block-note">
    {text}
    {link && (
      <>
        {' '}
        <Link
          render={'href' in link ? <NextLink href={link.href} /> : <button type="button" onClick={link.onClick} />}
          variant="inherit"
          className="cursor-pointer underline"
          data-testid="change-block-link"
        >
          {VIEW_TRANSACTION_LABEL}
        </Link>
      </>
    )}
  </span>
)

export default ChangeBlockNote
