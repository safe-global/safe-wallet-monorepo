import type { ReactElement, ReactNode } from 'react'
import { Typography } from '@safe-global/views/components/ui/typography'

const DESCRIPTION = {
  off: 'Choose a trusted Recoverer to recover your Safe account if you ever lose access. Enabling the Account recovery module will require a transaction.',
  on: 'The trusted Recoverer will be able to recover your Safe account if you ever lose access. You can change Recoverers or alter your recovery setup at any time.',
  blockedByAllowlist:
    "The allowlist of this Safe account blocks account recovery. The Recoverer can't recover your Safe account until the allowlist and its guard are removed.",
} as const

export type RecoveryStatus = keyof typeof DESCRIPTION

type RecoverySettingsDescriptionProps = {
  status: RecoveryStatus
  learnMoreLink: ReactNode
}

const RecoverySettingsDescription = ({ status, learnMoreLink }: RecoverySettingsDescriptionProps): ReactElement => (
  <Typography className="mb-4">
    {DESCRIPTION[status]} {learnMoreLink}
  </Typography>
)

export default RecoverySettingsDescription
