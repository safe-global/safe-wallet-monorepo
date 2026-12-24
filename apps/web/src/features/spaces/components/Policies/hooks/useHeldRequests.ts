import { useMemo } from 'react'
import type { SpacePoliciesGetPendingPoliciesV1ApiArg } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { useSpacePoliciesGetPendingPoliciesV1Query } from '@/store/api/gateway/spacePolicies'
import { useCurrentSpaceId } from '../../../public/hooks/useCurrentSpaceId'

/** Every guard policy type, so that CGW lists every request of the guard, whatever its rules set. */
const GUARD_POLICY_TYPES: SpacePoliciesGetPendingPoliciesV1ApiArg['types'] = [
  'allow',
  'deny',
  'cosigner',
  'erc20-transfer',
  'multisend',
  'native-transfer',
]

export type HeldRequests = {
  /** `undefined` while loading, or when no guard is given. */
  roots?: string[]
  error?: unknown
}

/**
 * The roots of the requests that the guard holds for the Safe: requested, and neither applied, withdrawn nor expired. CGW
 * reads them from the policy indexer, and gives such a request its `readyAt`. The guard takes an expired root again
 * without `invalidateRoot`.
 */
export const useHeldRequests = (chainId?: string, safeAddress?: string, guardAddress?: string): HeldRequests => {
  const spaceId = useCurrentSpaceId()
  const skip = !spaceId || !chainId || !safeAddress || !guardAddress
  const { currentData, error } = useSpacePoliciesGetPendingPoliciesV1Query(
    { spaceId: spaceId ?? '', types: GUARD_POLICY_TYPES, safes: [`${chainId}:${safeAddress}`] },
    { skip, refetchOnMountOrArgChange: true },
  )

  const roots = useMemo(() => {
    if (!currentData || !guardAddress) {
      return
    }
    return currentData.flatMap((change) =>
      change.kind === 'delayed-guard-policies' &&
      change.status !== 'expired' &&
      change.readyAt !== null &&
      change.guard !== null &&
      sameAddress(change.guard, guardAddress) &&
      sameAddress(change.safe.address, safeAddress)
        ? [change.root]
        : [],
    )
  }, [currentData, guardAddress, safeAddress])

  return { roots, error: skip ? undefined : error }
}
