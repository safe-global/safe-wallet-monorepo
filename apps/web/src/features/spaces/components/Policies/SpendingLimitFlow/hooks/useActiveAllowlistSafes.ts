import { useMemo } from 'react'
import { isActiveAllowlistPolicy, type PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'
import useChains from '@/hooks/useChains'
import { useAppSelector } from '@/store'
import { isAuthenticated } from '@/store/authSlice'
import { useSpacePoliciesGetActivePoliciesV1Query } from '@/store/api/gateway/spacePolicies'
import { useCurrentSpaceId } from '../../../../public/hooks/useCurrentSpaceId'
import { TABLE_POLICY_TYPES, toActiveRows } from '../../hooks/useSpacePolicies'

const NO_SAFES: PolicySafe[] = []

/** The Safes whose allowlist guard is in the transaction slot, where it refuses any spending limit change. */
export const useActiveAllowlistSafes = (): { safes: PolicySafe[]; isLoading: boolean } => {
  const spaceId = useCurrentSpaceId()
  const isUserSignedIn = useAppSelector(isAuthenticated)
  const { configs: chains } = useChains()
  const { currentData, isLoading } = useSpacePoliciesGetActivePoliciesV1Query(
    { spaceId: spaceId ?? '', types: TABLE_POLICY_TYPES },
    { skip: !isUserSignedIn || !spaceId },
  )

  const safes = useMemo(
    () =>
      currentData
        ? toActiveRows(currentData, chains)
            .filter(
              (policy) => isActiveAllowlistPolicy(policy) && (policy.enabled || policy.missingGuardSlot === 'module'),
            )
            .map((policy) => policy.safe)
        : NO_SAFES,
    [currentData, chains],
  )

  return { safes, isLoading: !!isLoading }
}
