import { useMemo } from 'react'
import type { ActivePolicyDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { isActiveAllowlistPolicy, type PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'
import { isSetGuardAccess } from '@/features/policy-guard/public/services/guardExit'
import useChains from '@/hooks/useChains'
import { useAppSelector } from '@/store'
import { isAuthenticated } from '@/store/authSlice'
import { useSpacePoliciesGetActivePoliciesV1Query } from '@/store/api/gateway/spacePolicies'
import { useCurrentSpaceId } from '../../../../public/hooks/useCurrentSpaceId'
import { TABLE_POLICY_TYPES, toActiveRows } from '../../hooks/useSpacePolicies'

const NO_SAFES: PolicySafe[] = []

/** The rule an applied removal binds on `setGuard`: the guard is still on, waiting to be taken off. */
const isGuardExitDto = (dto: ActivePolicyDto): boolean =>
  dto.type === 'allow' &&
  dto.enforcement.via === 'guard' &&
  !!dto.enforcement.guards.transactionGuard &&
  isSetGuardAccess(dto.enforcement.access, dto.safe.address)

/** The Safes whose recipient allowlist is in force: its guard, in the transaction slot, refuses any spending limit change. */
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
        ? [
            ...toActiveRows(currentData, chains)
              .filter((policy) => isActiveAllowlistPolicy(policy) && policy.enabled)
              .map((policy) => policy.safe),
            ...currentData.filter(isGuardExitDto).map((dto) => dto.safe),
          ]
        : NO_SAFES,
    [currentData, chains],
  )

  return { safes, isLoading: !!isLoading }
}
