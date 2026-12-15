import { useContext, type ReactElement } from 'react'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import ConfigurationUnavailableAlert from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ConfigurationUnavailableAlert'
import { getRequestedRoots, hasPolicyGuardCall } from '@/features/policy-guard/public/services/policyGuardEncoders'
import useChainId from '@/hooks/useChainId'
import useSafeInfo from '@/hooks/useSafeInfo'
import AllowlistTransactionCalls from '../RecipientAllowlistFlow/ReviewStep/AllowlistTransactionCalls'
import { useTransactionCalls } from '../RecipientAllowlistFlow/hooks/useTransactionCalls'
import { useStoredConfigurationRequest } from '../hooks/useStoredConfigurationRequest'

const NO_CALLS: never[] = []

/** The rules of a queued transaction that calls a known policy guard; nothing for any other transaction. */
const QueuedPolicyRules = (): ReactElement | null => {
  const { safeTx } = useContext(SafeTxContext)
  const chainId = useChainId()
  const { safeAddress } = useSafeInfo()
  const calls = useTransactionCalls(safeTx) ?? NO_CALLS
  const roots = getRequestedRoots(chainId, calls)
  // The app requests one root per transaction, so no stored set can match a transaction that requests several
  const root = roots.length === 1 ? roots[0] : undefined
  const { configurations, isLoading } = useStoredConfigurationRequest({ chainId, safeAddress }, root)

  if (!hasPolicyGuardCall(chainId, calls)) return null
  if (isLoading) return <Skeleton className="h-24 w-full" data-testid="queued-policy-rules-loading" />

  return (
    <>
      {roots.length > 0 && !configurations && <ConfigurationUnavailableAlert />}
      <AllowlistTransactionCalls safeTx={safeTx} requestedConfigurations={configurations} />
    </>
  )
}

export default QueuedPolicyRules
