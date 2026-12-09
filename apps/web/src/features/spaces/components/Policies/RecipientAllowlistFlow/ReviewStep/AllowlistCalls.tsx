import { useCallback, type ReactElement } from 'react'
import type { MetaTransactionData } from '@safe-global/types-kit'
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
import AllowlistSetupActions, { type RequestLookup } from './AllowlistSetupActions'

export type AllowlistCallsProps = {
  calls?: MetaTransactionData[]
  /** What CGW stored for the request, whose calldata carries only its root; a set that does not match is warned about. */
  requestedConfigurations?: PolicyConfiguration[]
  requestLookup?: RequestLookup
  /** Names the request that a root belongs to; with it, each `invalidateRoot` call shows its root. */
  describeRoot?: (root: string) => string | undefined
}

/** The calls of a transaction of the current Safe, with the rules that each guard call sets. */
const AllowlistCalls = ({
  calls,
  requestedConfigurations,
  requestLookup,
  describeRoot,
}: AllowlistCallsProps): ReactElement | null => {
  const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true
  const getAddressInfo = useAllowlistAddressInfo()
  const chainId = useChainId()
  const { safeAddress } = useSafeInfo()
  const getConfigurations = useCallback(
    (call: MetaTransactionData) => getCallConfigurations(call, requestedConfigurations),
    [requestedConfigurations],
  )

  if (!chainId || !safeAddress || !calls || !isAllowlistEnabled) {
    return null
  }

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
        requestLookup={requestLookup}
        describeRoot={describeRoot}
      />
    </>
  )
}

export default AllowlistCalls
