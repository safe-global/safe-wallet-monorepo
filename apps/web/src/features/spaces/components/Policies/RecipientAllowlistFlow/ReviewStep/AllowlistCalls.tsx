import { useCallback, type ReactElement } from 'react'
import type { MetaTransactionData } from '@safe-global/types-kit'
import { FEATURES } from '@safe-global/utils/utils/chains'
import ConfigurationMismatchAlert from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ConfigurationMismatchAlert'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import {
  getCallConfigurations,
  getConfigurationRoot,
  getInvalidatedRoot,
  isInvalidatedRootMismatch,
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
  /** What CGW stored for each root a cancel withdraws: listed under the root it hashes to; a set that matches none is warned about. */
  invalidatedConfigurations?: PolicyConfiguration[][]
  /** Names the request that a root belongs to; with it, each `invalidateRoot` call shows its root. */
  describeRoot?: (root: string) => string | undefined
}

/** The calls of a transaction of the current Safe, with the rules that each guard call sets. */
const AllowlistCalls = ({
  calls,
  requestedConfigurations,
  requestLookup,
  invalidatedConfigurations,
  describeRoot,
}: AllowlistCallsProps): ReactElement | null => {
  const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true
  const getAddressInfo = useAllowlistAddressInfo()
  const chainId = useChainId()
  const { safeAddress } = useSafeInfo()
  const getConfigurations = useCallback(
    (call: MetaTransactionData) => {
      const invalidatedRoot = invalidatedConfigurations && getInvalidatedRoot(call)

      return invalidatedRoot
        ? invalidatedConfigurations.find((stored) => getConfigurationRoot(stored) === invalidatedRoot)
        : getCallConfigurations(call, requestedConfigurations)
    },
    [requestedConfigurations, invalidatedConfigurations],
  )

  if (!chainId || !safeAddress || !calls || !isAllowlistEnabled) {
    return null
  }

  const isRootMismatch = !!requestedConfigurations && isRequestedRootMismatch(chainId, calls, requestedConfigurations)
  const isCancelMismatch =
    !!invalidatedConfigurations && isInvalidatedRootMismatch(chainId, calls, invalidatedConfigurations)

  return (
    <>
      {isRootMismatch && <ConfigurationMismatchAlert />}
      {isCancelMismatch && <ConfigurationMismatchAlert of="cancel" />}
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
