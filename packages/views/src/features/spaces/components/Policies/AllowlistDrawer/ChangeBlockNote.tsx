import type { ReactElement } from 'react'
import NextLink, { type LinkProps } from 'next/link'
import { Link } from '@safe-global/views/components/ui/link'

export type ChangeBlockTarget = { onClick: () => void } | { href: LinkProps['href'] }

export type ChangeBlockAction = ChangeBlockTarget & { label: string }

export type ChangeBlockNoteProps = {
  text?: string
  action?: ChangeBlockAction
}

/** Why the allowlist can't be changed now, with the way out: to the transaction in the way, or another try. */
const ChangeBlockNote = ({ text, action }: ChangeBlockNoteProps): ReactElement => (
  <span data-testid="change-block-note">
    {text}
    {action && (
      <>
        {' '}
        <Link
          render={
            'href' in action ? <NextLink href={action.href} /> : <button type="button" onClick={action.onClick} />
          }
          variant="inherit"
          className="cursor-pointer underline"
          data-testid="change-block-action"
        >
          {action.label}
        </Link>
      </>
    )}
  </span>
)

export default ChangeBlockNote
