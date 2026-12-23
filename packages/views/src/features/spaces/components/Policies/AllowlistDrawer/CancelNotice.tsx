import type { ReactElement } from 'react'
import { Alert, AlertDescription, AlertSeverityIcon } from '@safe-global/views/components/ui/alert'
import { Link } from '@safe-global/views/components/ui/link'

export type CancelNoticeProps = {
  /** One sentence per line: about the cancel queued for a change, or about the change a cancel stops. */
  lines: string[]
  /** Follows the lines, to the row of the cancel. */
  link?: { label: string; onClick: () => void }
}

/** What the panels of a change and of its cancel say about each other. */
const CancelNotice = ({ lines, link }: CancelNoticeProps): ReactElement => (
  <Alert variant="info" data-testid="cancel-notice">
    <AlertSeverityIcon variant="info" />
    <AlertDescription>
      {lines.join(' ')}
      {link && (
        <>
          {' '}
          <Link
            render={<button type="button" />}
            variant="inherit"
            className="cursor-pointer underline"
            onClick={link.onClick}
            data-testid="cancel-notice-link"
          >
            {link.label}
          </Link>
        </>
      )}
    </AlertDescription>
  </Alert>
)

export default CancelNotice
