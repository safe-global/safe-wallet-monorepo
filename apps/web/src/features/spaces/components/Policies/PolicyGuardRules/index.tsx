import type { ReactElement } from 'react'
import type { MetaTransactionData } from '@safe-global/types-kit'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import ConfigurationUnavailableAlert from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ConfigurationUnavailableAlert'
import { hasPolicyGuardCall } from '@/features/policy-guard/public/services/policyGuardEncoders'
import useChainId from '@/hooks/useChainId'
import AllowlistCalls from '../RecipientAllowlistFlow/ReviewStep/AllowlistCalls'
import { useTransactionCalls } from '../RecipientAllowlistFlow/hooks/useTransactionCalls'
import { useRequestedConfigurations } from '../hooks/useRequestedConfigurations'

const NO_CALLS: never[] = []

export type PolicyGuardRulesProps = {
  transaction?: MetaTransactionData
  /** An executed transaction gets no warning about rules that the app cannot show: nobody signs it any more. */
  isExecuted?: boolean
}

/** The rules of a transaction of the current Safe that calls a known policy guard; nothing for any other transaction. */
const PolicyGuardRules = ({ transaction, isExecuted = false }: PolicyGuardRulesProps): ReactElement | null => {
  const chainId = useChainId()
  const calls = useTransactionCalls(transaction) ?? NO_CALLS
  const { configurations, isLoading, isUnavailable } = useRequestedConfigurations(calls)

  if (!hasPolicyGuardCall(chainId, calls)) return null
  if (isLoading) return <Skeleton className="h-24 w-full" data-testid="policy-guard-rules-loading" />

  return (
    <div className="flex flex-col gap-4">
      {isUnavailable && !isExecuted && <ConfigurationUnavailableAlert />}
      <AllowlistCalls calls={calls} requestedConfigurations={configurations} />
    </div>
  )
}

export default PolicyGuardRules
