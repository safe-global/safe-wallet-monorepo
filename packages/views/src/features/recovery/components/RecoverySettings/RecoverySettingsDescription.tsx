import type { ReactElement, ReactNode } from 'react'
import InlineRetryError from '@safe-global/views/components/common/InlineRetryError'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { Typography } from '@safe-global/views/components/ui/typography'

const DESCRIPTION = {
  off: 'Choose a trusted Recoverer to recover your Safe account if you ever lose access. Enabling the Account recovery module will require a transaction.',
  on: 'The trusted Recoverer will be able to recover your Safe account if you ever lose access. You can change Recoverers or alter your recovery setup at any time.',
  blockedByAllowlist:
    "The allowlist of this Safe account blocks account recovery. The Recoverer can't recover your Safe account until the allowlist and its guard are removed.",
} as const

export type RecoveryStatus = keyof typeof DESCRIPTION | 'loading' | 'error'

type RecoverySettingsDescriptionProps = {
  status: RecoveryStatus
  learnMoreLink: ReactNode
  onRetry: () => void
}

const RecoverySettingsDescription = ({
  status,
  learnMoreLink,
  onRetry,
}: RecoverySettingsDescriptionProps): ReactElement => {
  if (status === 'loading') {
    return <Skeleton className="mb-4 h-12 w-full" data-testid="recovery-description-loading" />
  }

  if (status === 'error') {
    return (
      <div className="mb-4">
        <InlineRetryError message="Could not check whether an allowlist blocks account recovery" onRetry={onRetry} />
      </div>
    )
  }

  return (
    <Typography className="mb-4">
      {DESCRIPTION[status]} {learnMoreLink}
    </Typography>
  )
}

export default RecoverySettingsDescription
