import type { ReactElement } from 'react'
import { Typography } from '@safe-global/views/components/ui/typography'
import { getSetupDelayText, SETUP_DELAY_LOAD_ERROR_TEXT } from './constants'
import LoadErrorAlert from './LoadErrorAlert'

type SetupDelayNoticeProps = {
  /** Undefined when the delay could not be read. */
  delaySeconds?: number
  onRetry: () => void
}

/** How long a later change of the allowlist waits, for the signers of its first setup. */
const SetupDelayNotice = ({ delaySeconds, onRetry }: SetupDelayNoticeProps): ReactElement =>
  delaySeconds === undefined ? (
    <LoadErrorAlert message={SETUP_DELAY_LOAD_ERROR_TEXT} onRetry={onRetry} data-testid="allowlist-setup-delay-error" />
  ) : (
    <Typography variant="paragraph-small" as="p" data-testid="allowlist-setup-delay">
      {getSetupDelayText(delaySeconds)}
    </Typography>
  )

export default SetupDelayNotice
