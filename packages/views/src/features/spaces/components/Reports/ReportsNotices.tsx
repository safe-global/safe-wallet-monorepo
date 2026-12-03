import type { ReactElement } from 'react'

import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertSeverityIcon,
  AlertTitle,
} from '@safe-global/views/components/ui/alert'
import { Button } from '@safe-global/views/components/ui/button'
import { Spinner } from '@safe-global/views/components/ui/spinner'

export const ReportsNotices = ({
  unreadNotice,
  isRetrying,
  onRetry,
}: {
  unreadNotice?: string
  isRetrying?: boolean
  onRetry: () => void
}): ReactElement | null => {
  if (!unreadNotice) return null

  return (
    <Alert variant="warning" outlined={false}>
      <AlertSeverityIcon variant="warning" />
      <AlertTitle>{unreadNotice}</AlertTitle>
      <AlertDescription>The total leaves them out.</AlertDescription>
      <AlertAction>
        <Button variant="outline" size="sm" disabled={isRetrying} onClick={onRetry}>
          {isRetrying && <Spinner data-icon="inline-start" />}
          Try again
        </Button>
      </AlertAction>
    </Alert>
  )
}
