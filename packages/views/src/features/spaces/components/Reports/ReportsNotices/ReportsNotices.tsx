import type { ReactElement } from 'react'

import { Alert, AlertAction, AlertSeverityIcon, AlertTitle } from '@safe-global/views/components/ui/alert'
import { Button } from '@safe-global/views/components/ui/button'

import {
  BREAKDOWN_ERROR,
  EXPORT_ERRORS,
  REFRESH_ERRORS,
  unreadNoticeTitle,
} from '@safe-global/views/features/spaces/components/Reports/copy'
import type { ReportsError, UnreadSafeAccounts } from '@safe-global/views/features/spaces/components/Reports/types'

const ErrorNotice = ({ title }: { title: string }): ReactElement => (
  <Alert variant="destructive">
    <AlertSeverityIcon variant="destructive" />
    <AlertTitle>{title}</AlertTitle>
  </Alert>
)

export const ReportsNotices = ({
  exportError,
  refreshError,
  isBreakdownFailed = false,
  unread,
  onRetryUnread,
}: {
  exportError?: ReportsError
  refreshError?: ReportsError
  isBreakdownFailed?: boolean
  unread?: UnreadSafeAccounts
  onRetryUnread: () => void
}): ReactElement => (
  <>
    {refreshError && <ErrorNotice title={REFRESH_ERRORS[refreshError]} />}
    {exportError && <ErrorNotice title={EXPORT_ERRORS[exportError]} />}
    {isBreakdownFailed && <ErrorNotice title={BREAKDOWN_ERROR} />}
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
