import type { ReactElement } from 'react'
import { Button } from '@safe-global/views/components/ui/button'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import { RETRY_LABEL } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'

const LoadErrorAlert = ({
  message,
  onRetry,
  'data-testid': testId,
}: {
  message: string
  onRetry: () => void
  'data-testid': string
}): ReactElement => (
  <StatusAlert
    tone="error"
    description={message}
    action={
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        {RETRY_LABEL}
      </Button>
    }
    data-testid={testId}
  />
)

export default LoadErrorAlert
