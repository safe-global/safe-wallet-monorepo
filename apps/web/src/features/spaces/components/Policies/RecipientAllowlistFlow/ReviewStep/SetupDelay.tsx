import type { ReactElement } from 'react'
import type { MetaTransactionData } from '@safe-global/types-kit'
import SetupDelayNotice from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/SetupDelayNotice'
import { usePolicyGuardDelayRead } from '@/features/policy-guard/public/hooks/usePolicyGuardDelayRead'
import useChainId from '@/hooks/useChainId'
import useSafeInfo from '@/hooks/useSafeInfo'
import { getSetupGuard } from './getSetupGuard'

/** The delay of the guard that a first setup installs on the current Safe; nothing for any other calls. */
const SetupDelay = ({ calls }: { calls: MetaTransactionData[] }): ReactElement | null => {
  const chainId = useChainId()
  const { safeAddress } = useSafeInfo()
  const { delaySeconds, isError, refetch } = usePolicyGuardDelayRead(
    chainId,
    getSetupGuard(chainId, safeAddress, calls),
  )

  return delaySeconds !== undefined || isError ? (
    <SetupDelayNotice delaySeconds={delaySeconds} onRetry={refetch} />
  ) : null
}

export default SetupDelay
