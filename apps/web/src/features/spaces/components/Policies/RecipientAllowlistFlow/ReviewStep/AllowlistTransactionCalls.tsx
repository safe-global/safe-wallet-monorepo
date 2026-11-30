import { useCallback, useMemo, type ReactElement } from 'react'
import type { MetaTransactionData, SafeTransaction } from '@safe-global/types-kit'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope'
import { FEATURES } from '@safe-global/utils/utils/chains'
import ConfigurationMismatchAlert from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ConfigurationMismatchAlert'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { decodeErc20TransferPolicyData } from '@/features/policy-guard/public/services/allowlistConfigurations'
import {
  describeSetupCall,
  getCallConfigurations,
  isRequestedRootMismatch,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { useHasFeature } from '@/hooks/useChains'
import { useAllowlistAddressInfo } from '../hooks/useAllowlistAddressInfo'
import { toTransactionCalls } from '../utils/transactionCalls'
import AllowlistSetupActions from './AllowlistSetupActions'

type AllowlistTransactionCallsProps = {
  safeTx?: SafeTransaction
  /** What CGW stored for each request, whose calldata carries only its root; a set that matches none is warned about. */
  requestedConfigurations?: PolicyConfiguration[][]
}

/** The create review's rule-by-rule calls, for a transaction built elsewhere: an apply, or a queued setup. */
const AllowlistTransactionCalls = ({
  safeTx,
  requestedConfigurations,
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
    (call: MetaTransactionData) =>
      requestedConfigurations?.map((requested) => getCallConfigurations(call, requested)).find(Boolean) ??
      getCallConfigurations(call),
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
        describeCall={describeSetupCall}
        decodeRecipients={decodeErc20TransferPolicyData}
        getAddressInfo={getAddressInfo}
      />
    </>
  )
}

export default AllowlistTransactionCalls
