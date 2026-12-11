import type { ReactElement } from 'react'

import { Alert, AlertAction, AlertSeverityIcon, AlertTitle } from '@safe-global/views/components/ui/alert'
import { Button } from '@safe-global/views/components/ui/button'

import { EXPORT_ERRORS, unreadNoticeTitle } from '@safe-global/views/features/spaces/components/Reports/copy'
import type { ReportsError, UnreadSafeAccounts } from '@safe-global/views/features/spaces/components/Reports/types'

const ErrorNotice = ({ title }: { title: string }): ReactElement => (
  <Alert variant="destructive">
    <AlertSeverityIcon variant="destructive" />
    <AlertTitle>{title}</AlertTitle>
  </Alert>
)

export const ReportsNotices = ({
  exportError,
  unread,
  onRetryUnread,
}: {
  exportError?: ReportsError
  unread?: UnreadSafeAccounts
  onRetryUnread: () => void
}): ReactElement => (
  <>
    {exportError && <ErrorNotice title={EXPORT_ERRORS[exportError]} />}
    {unread && (
      <Alert variant="warning" outlined={false}>
        <AlertSeverityIcon variant="warning" />
        <AlertTitle>{unreadNoticeTitle(unread)}</AlertTitle>
        <AlertAction>
          <Button variant="outline" size="sm" onClick={onRetryUnread}>
            Try again
          </Button>
        </AlertAction>
      </Alert>
    )}
  </>
)
