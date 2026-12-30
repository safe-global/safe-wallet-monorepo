import type { ReactElement } from 'react'
import type { MetaTransactionData } from '@safe-global/types-kit'
import SetupDelayNotice from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/SetupDelayNotice'
import { usePolicyGuardDelayRead } from '@/features/policy-guard/public/hooks/usePolicyGuardDelayRead'
import { getInstalledGuard } from '@/features/policy-guard/public/services/policyGuardEncoders'
import useChainId from '@/hooks/useChainId'
import useSafeInfo from '@/hooks/useSafeInfo'

/** The delay of the guard that the calls install on the current Safe; nothing when they install none. */
const SetupDelay = ({ calls }: { calls: MetaTransactionData[] }): ReactElement | null => {
  const chainId = useChainId()
  const { safeAddress } = useSafeInfo()
  const { delaySeconds, isError, refetch } = usePolicyGuardDelayRead(
    chainId,
    getInstalledGuard(chainId, safeAddress, calls),
  )

  return delaySeconds !== undefined || isError ? (
    <SetupDelayNotice delaySeconds={delaySeconds} onRetry={refetch} />
  ) : null
}

export default SetupDelay
