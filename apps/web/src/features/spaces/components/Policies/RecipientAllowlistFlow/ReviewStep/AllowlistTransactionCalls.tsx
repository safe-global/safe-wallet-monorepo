import { useCallback, type ReactElement } from 'react'
import type { MetaTransactionData, SafeTransaction } from '@safe-global/types-kit'
import { FEATURES } from '@safe-global/utils/utils/chains'
import ConfigurationMismatchAlert from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ConfigurationMismatchAlert'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import {
  getCallConfigurations,
  isRequestedRootMismatch,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import useChainId from '@/hooks/useChainId'
import { useHasFeature } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useAllowlistAddressInfo } from '../hooks/useAllowlistAddressInfo'
import { useTransactionCalls } from '../hooks/useTransactionCalls'
import AllowlistSetupActions from './AllowlistSetupActions'

type AllowlistTransactionCallsProps = {
  safeTx?: SafeTransaction
  /** What CGW stored for the request, whose calldata carries only its root; a set that does not match is warned about. */
  requestedConfigurations?: PolicyConfiguration[]
}

/** The create review's rule-by-rule calls, for a transaction built elsewhere: an apply, or a queued setup. */
const AllowlistTransactionCalls = ({
  safeTx,
  requestedConfigurations,
}: AllowlistTransactionCallsProps): ReactElement | null => {
  const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true
  const getAddressInfo = useAllowlistAddressInfo()
  const chainId = useChainId()
  const { safeAddress } = useSafeInfo()
  const calls = useTransactionCalls(safeTx)
  const getConfigurations = useCallback(
    (call: MetaTransactionData) => getCallConfigurations(call, requestedConfigurations),
    [requestedConfigurations],
  )

  if (!chainId || !safeAddress || !calls || !isAllowlistEnabled) return null

  const isRootMismatch = !!requestedConfigurations && isRequestedRootMismatch(chainId, calls, requestedConfigurations)

  return (
    <>
      {isRootMismatch && <ConfigurationMismatchAlert />}
      <AllowlistSetupActions
        chainId={chainId}
        safeAddress={safeAddress}
        calls={calls}
        getConfigurations={getConfigurations}
        getAddressInfo={getAddressInfo}
      />
    </>
  )
}

export default AllowlistTransactionCalls
