import { useCallback, useMemo, type ReactElement } from 'react'
import type { MetaTransactionData, SafeTransaction } from '@safe-global/types-kit'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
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
import { useHasFeature } from '@/hooks/useChains'
import { useAllowlistAddressInfo } from '../hooks/useAllowlistAddressInfo'
import { toTransactionCalls } from '../utils/transactionCalls'
import AllowlistSetupActions from './AllowlistSetupActions'

type AllowlistTransactionCallsProps = {
  safeTx?: SafeTransaction
  /** What CGW stored for the request, whose calldata carries only its root; a set that does not match is warned about. */
  requestedConfigurations?: PolicyConfiguration[]
  /** What CGW stored for each root a cancel withdraws: listed under the root it hashes to; a set that matches none is warned about. */
  invalidatedConfigurations?: PolicyConfiguration[][]
  /** Names the request that a root belongs to; with it, each `invalidateRoot` call shows its root. */
  describeRoot?: (root: string) => string | undefined
}

/** The create review's rule-by-rule calls, for a transaction built elsewhere: an apply, or a queued setup. */
const AllowlistTransactionCalls = ({
  safeTx,
  requestedConfigurations,
  invalidatedConfigurations,
  describeRoot,
}: AllowlistTransactionCallsProps): ReactElement | null => {
  const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true
  const getAddressInfo = useAllowlistAddressInfo()
  const scope = useSafeScope()
  const chainId = scope?.chainId
  const safeAddress = scope?.safeAddress

  const calls = useMemo(() => {
    if (!safeTx || !chainId) return undefined
    const { to, value, data, operation } = safeTx.data
    return toTransactionCalls(chainId, { to, value, data, operation })
  }, [safeTx, chainId])
  const getConfigurations = useCallback(
    (call: MetaTransactionData) => {
      const invalidatedRoot = invalidatedConfigurations && getInvalidatedRoot(call)

      return invalidatedRoot
        ? invalidatedConfigurations.find((stored) => getConfigurationRoot(stored) === invalidatedRoot)
        : getCallConfigurations(call, requestedConfigurations)
    },
    [requestedConfigurations, invalidatedConfigurations],
  )

  if (!chainId || !safeAddress || !calls || !isAllowlistEnabled) return null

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
        describeRoot={describeRoot}
      />
    </>
  )
}

export default AllowlistTransactionCalls
