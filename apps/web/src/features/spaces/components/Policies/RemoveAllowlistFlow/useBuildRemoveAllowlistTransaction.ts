import { useContext, useEffect, useMemo, useState } from 'react'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { asError } from '@safe-global/utils/services/exceptions/utils'
import type { CreatePolicyConfigurationRequestDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { GUARD_READ_ERROR } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { buildAllowlistRemovalConfigurations } from '@/features/policy-guard/public/services/allowlistConfigurations'
import { getConfigurationLimitError } from '@/features/policy-guard/public/services/allowlistLimits'
import { buildGuardRemovalCleanupConfigurations } from '@/features/policy-guard/public/services/guardRemoval'
import {
  createRequestConfigurationTxs,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { useHasFeature } from '@/hooks/useChains'
import { createMultiSendCallOnlyTx } from '@/services/tx/tx-sender/create'
import { useHeldRequests } from '../hooks/useHeldRequests'
import type { AllowlistRule } from '@/features/policy-guard/public/types'

/** The two requests of the removal, or the error to show. Neither while an input is still loading. */
type PlannedRemoval = { requests?: CreatePolicyConfigurationRequestDto[]; heldRoots?: string[]; error?: Error }

/**
 * Sets the batch that requests both roots of the removal: the deletion of the rules, then the clean-up that the guard
 * removal applies. A request the guard still holds, such as the clean-up of an earlier removal, is withdrawn first.
 * Returns what CGW must store to apply them later.
 */
export const useBuildRemoveAllowlistTransaction = (
  guardAddress: string,
  rules: AllowlistRule[],
): CreatePolicyConfigurationRequestDto[] | undefined => {
  const { setSafeTx, setSafeTxError } = useContext(SafeTxContext)
  const scope = useSafeScope()
  const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true
  const [requests, setRequests] = useState<CreatePolicyConfigurationRequestDto[]>()
  const sdk = scope?.sdk
  const chainId = scope?.chainId
  const safeAddress = scope?.safeAddress
  const { roots: heldRoots, error: heldRequestsError } = useHeldRequests(chainId, safeAddress, guardAddress)
  // Keyed by value so an equal but re-created array does not rebuild the transaction.
  const rulesKey = JSON.stringify(rules)

  const planned = useMemo((): PlannedRemoval => {
    if (heldRequestsError) return { error: new Error(GUARD_READ_ERROR, { cause: heldRequestsError }) }
    if (!isAllowlistEnabled || !sdk || !chainId || !safeAddress || !heldRoots) return {}

    let configurationsPerRequest: CreatePolicyConfigurationRequestDto['configurations'][]
    try {
      configurationsPerRequest = [
        buildAllowlistRemovalConfigurations({ chainId, safeAddress, rules: JSON.parse(rulesKey) }),
        buildGuardRemovalCleanupConfigurations(chainId, safeAddress),
      ]
    } catch (e) {
      return { error: asError(e) }
    }
    const requests = configurationsPerRequest.map((configurations) => ({
      configurations,
      root: getConfigurationRoot(configurations),
    }))
    const limitError = requests.map(({ configurations }) => getConfigurationLimitError(configurations)).find(Boolean)
    return limitError ? { error: new Error(limitError) } : { requests, heldRoots }
  }, [heldRequestsError, isAllowlistEnabled, sdk, chainId, safeAddress, heldRoots, rulesKey])

  useEffect(() => {
    setRequests(undefined)
    setSafeTx(undefined)
    setSafeTxError(planned.error)
    if (!planned.requests || !planned.heldRoots) return

    const { requests, heldRoots } = planned
    const roots = requests.map(({ root }) => root)
    let isStale = false
    createMultiSendCallOnlyTx(createRequestConfigurationTxs(guardAddress, roots, heldRoots), scope)
      .then((tx) => {
        if (isStale) return
        setSafeTx(tx)
        setRequests(requests)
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
