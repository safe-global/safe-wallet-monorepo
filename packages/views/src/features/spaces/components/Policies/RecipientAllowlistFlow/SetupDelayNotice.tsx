import type { ReactElement } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import { Button } from '@safe-global/views/components/ui/button'
import { Typography } from '@safe-global/views/components/ui/typography'
import { getSetupDelayText, RETRY_LABEL, SETUP_DELAY_LOAD_ERROR_TEXT } from './constants'

type SetupDelayNoticeProps = {
  /** Undefined when the delay could not be read. */
  delaySeconds?: number
  onRetry: () => void
}

/** How long a later change of the allowlist waits, for the signers of its first setup. */
const SetupDelayNotice = ({ delaySeconds, onRetry }: SetupDelayNoticeProps): ReactElement =>
  delaySeconds === undefined ? (
    <StatusAlert
      tone="error"
      description={SETUP_DELAY_LOAD_ERROR_TEXT}
      action={
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          {RETRY_LABEL}
        </Button>
      }
      data-testid="allowlist-setup-delay-error"
    />
  ) : (
    <Typography variant="paragraph-small" as="p" data-testid="allowlist-setup-delay">
      {getSetupDelayText(delaySeconds)}
    </Typography>
  )

export default SetupDelayNotice
