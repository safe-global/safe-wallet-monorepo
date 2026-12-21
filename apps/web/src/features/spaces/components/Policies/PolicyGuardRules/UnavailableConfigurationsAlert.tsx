import type { ReactElement } from 'react'
import ConfigurationUnavailableAlert from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ConfigurationUnavailableAlert'
import { getRequestedRoots, isRequestedRootMismatch } from '@/features/policy-guard/public/services/policyGuardEncoders'
import useChainId from '@/hooks/useChainId'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useStoredConfigurationRequest } from '../hooks/useStoredConfigurationRequest'
import { useTransactionCalls } from '../RecipientAllowlistFlow/hooks/useTransactionCalls'
import type { PolicyGuardRulesProps } from './index'

const NO_CALLS: never[] = []

/**
 * The warning for a transaction that requests configurations from a known policy guard which CGW has not stored, for where the
 * generic actions list shows its calls, such as a batch that also does something else. Fetched for the first request.
 */
const UnavailableConfigurationsAlert = ({
  transaction,
  isExecuted = false,
}: PolicyGuardRulesProps): ReactElement | null => {
  const chainId = useChainId()
  const { safeAddress } = useSafeInfo()
  const calls = useTransactionCalls(transaction) ?? NO_CALLS
  const root = isExecuted ? undefined : getRequestedRoots(chainId, calls)[0]
  const { configurations, isLoading } = useStoredConfigurationRequest({ chainId, safeAddress }, root)

  if (!root || isLoading || (configurations && !isRequestedRootMismatch(chainId, calls, configurations))) {
    return null
  }
  return <ConfigurationUnavailableAlert />
}

export default UnavailableConfigurationsAlert
