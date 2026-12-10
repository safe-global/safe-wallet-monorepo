import { useContext, useEffect, useMemo, useState } from 'react'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { asError } from '@safe-global/utils/services/exceptions/utils'
import type { PolicyConfigurationRequest } from '@/features/policy-guard/public/types'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { GUARD_READ_ERROR } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { buildAllowlistRemovalConfigurations } from '@/features/policy-guard/public/services/allowlistConfigurations'
import { getConfigurationLimitError } from '@/features/policy-guard/public/services/allowlistLimits'
import {
  createRequestConfigurationTxs,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { useHasFeature } from '@/hooks/useChains'
import { createMultiSendCallOnlyTx } from '@/services/tx/tx-sender/create'
import { useHeldRequests } from '../hooks/useHeldRequests'
import type { AllowlistRule } from '@/features/policy-guard/public/types'

/** The removal's request, or the error to show. Neither while an input is still loading. */
type PlannedRemoval = { request?: PolicyConfigurationRequest; heldRoots?: string[]; error?: Error }

/**
 * Sets the batch that requests the removal's one root. A request the guard still holds is withdrawn first. Returns what
 * CGW must store to apply it later.
 */
export const useBuildRemoveAllowlistTransaction = (
  guardAddress: string,
  rules: AllowlistRule[],
): PolicyConfigurationRequest[] | undefined => {
  const { setSafeTx, setSafeTxError } = useContext(SafeTxContext)
  const scope = useSafeScope()
  const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true
  const [requests, setRequests] = useState<PolicyConfigurationRequest[]>()
  const sdk = scope?.sdk
  const chainId = scope?.chainId
  const safeAddress = scope?.safeAddress
  const { roots: heldRoots, error: heldRequestsError } = useHeldRequests(chainId, safeAddress, guardAddress)
  // Keyed by value so an equal but re-created array does not rebuild the transaction.
  const rulesKey = JSON.stringify(rules)

  const planned = useMemo((): PlannedRemoval => {
    if (heldRequestsError) return { error: new Error(GUARD_READ_ERROR, { cause: heldRequestsError }) }
    if (!isAllowlistEnabled || !sdk || !chainId || !safeAddress || !heldRoots) return {}

    let configurations: PolicyConfigurationRequest['configurations']
    try {
      configurations = buildAllowlistRemovalConfigurations({ chainId, safeAddress, rules: JSON.parse(rulesKey) })
    } catch (e) {
      return { error: asError(e) }
    }
    const limitError = getConfigurationLimitError(configurations)
    if (limitError) return { error: new Error(limitError) }
    return { request: { configurations, root: getConfigurationRoot(configurations) }, heldRoots }
  }, [heldRequestsError, isAllowlistEnabled, sdk, chainId, safeAddress, heldRoots, rulesKey])

  useEffect(() => {
    setRequests(undefined)
    setSafeTx(undefined)
    setSafeTxError(planned.error)
    if (!planned.request || !planned.heldRoots) return

    const { request, heldRoots } = planned
    let isStale = false
    createMultiSendCallOnlyTx(createRequestConfigurationTxs(guardAddress, [request.root], heldRoots), scope)
      .then((tx) => {
        if (isStale) return
        setSafeTx(tx)
        setRequests([request])
      })
      .catch((e) => {
        if (!isStale) setSafeTxError(asError(e))
      })
    return () => {
      isStale = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `scope` is a new object on every Safe poll
  }, [planned, guardAddress, setSafeTx, setSafeTxError])

  return requests
}
