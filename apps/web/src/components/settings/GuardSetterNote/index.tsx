import type { ReactElement } from 'react'
import InlineRetryError from '@safe-global/views/components/common/InlineRetryError'
import { Typography } from '@safe-global/views/components/ui/typography'
import type { GuardSetterAccess } from '@/features/policy-guard/public/hooks/useGuardSetterAccess'

/** Why a guard of the Safe can't be removed now. */
const GuardSetterNote = ({ isRefused, error, refetch }: GuardSetterAccess): ReactElement | null => {
  if (error) {
    return (
      <div className="mt-2">
        <InlineRetryError message="Failed to check whether the guard can be removed" onRetry={refetch} />
      </div>
    )
  }

  return isRefused ? (
    <Typography variant="paragraph-small" color="muted" className="mt-2 block">
      This Safe account has an active allowlist. Remove the allowlist on the Policies page first.
    </Typography>
  ) : null
}

export default GuardSetterNote
