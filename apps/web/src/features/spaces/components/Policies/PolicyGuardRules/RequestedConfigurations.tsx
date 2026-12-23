import type { ReactElement } from 'react'
import type { MetaTransactionData } from '@safe-global/types-kit'
import ConfigurationUnavailableAlert from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ConfigurationUnavailableAlert'
import {
  getCallConfigurations,
  getRequestedRoot,
  isPolicyGuardCall,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import useChainId from '@/hooks/useChainId'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useAllowlistAddressInfo } from '../RecipientAllowlistFlow/hooks/useAllowlistAddressInfo'
import { useStoredConfigurationRequest } from '../hooks/useStoredConfigurationRequest'
import { useTransactionCalls } from '../RecipientAllowlistFlow/hooks/useTransactionCalls'
import PolicyConfigurationChanges from '../RecipientAllowlistFlow/ReviewStep/PolicyConfigurationChanges'

const NO_CALLS: never[] = []

export type RequestedConfigurationsProps = {
  transaction?: MetaTransactionData
  /** An executed transaction gets no warning about configurations that can't be shown: nobody signs it any more. */
  isExecuted?: boolean
}

type RequestProps = { request: MetaTransactionData; isExecuted: boolean }

/** What CGW stores for one request, when it hashes to the request's root; otherwise the warning, unless nobody signs any more. */
const RequestConfigurations = ({ request, isExecuted }: RequestProps): ReactElement | null => {
  const chainId = useChainId()
  const { safeAddress } = useSafeInfo()
  const getAddressInfo = useAllowlistAddressInfo()
  const stored = useStoredConfigurationRequest({ chainId, safeAddress }, getRequestedRoot(request))

  if (stored.isLoading) {
    return null
  }
  const configurations = getCallConfigurations(request, stored.configurations)
  if (configurations) {
    return (
      <PolicyConfigurationChanges
        chainId={chainId}
        safeAddress={safeAddress}
        configurations={configurations}
        getAddressInfo={getAddressInfo}
      />
    )
  }
  return isExecuted ? null : <ConfigurationUnavailableAlert />
}

/**
 * The configurations that a transaction requests from a known policy guard, for where the generic actions list shows its calls,
 * such as a batch that also does something else: each request's stored configurations, or the warning when they can't be shown.
 */
const RequestedConfigurations = ({
  transaction,
  isExecuted = false,
}: RequestedConfigurationsProps): ReactElement | null => {
  const chainId = useChainId()
  const calls = useTransactionCalls(transaction) ?? NO_CALLS
  const requests = calls.filter((call) => isPolicyGuardCall(chainId, call) && getRequestedRoot(call))

  if (requests.length === 0) {
    return null
  }
  return (
    <div className="flex flex-col gap-4">
      {requests.map((request, index) => (
        // A batch can request the same root twice, so the place in the batch keeps the key unique
        <RequestConfigurations
          key={`${getRequestedRoot(request)}-${index}`}
          request={request}
          isExecuted={isExecuted}
        />
      ))}
    </div>
  )
}

export default RequestedConfigurations
