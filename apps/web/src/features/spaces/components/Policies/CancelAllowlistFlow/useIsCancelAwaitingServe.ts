import { useEffect, useState } from 'react'
import { POLLING_INTERVAL } from '@/config/constants'
import { useSpacePoliciesGetPendingPoliciesV1Query } from '@/store/api/gateway/spacePolicies'
import { useCurrentSpaceId } from '../../../public/hooks/useCurrentSpaceId'
import { MAX_HOLD_MS } from '../hooks/useActivatingPolicies'
import { PENDING_POLICY_TYPES } from '../hooks/useSpacePolicies'
import type { PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'
import { isCancelAwaitingServe } from '../utils/cancelAllowlistRequest'

/**
 * Whether CGW still lists a root that the executed cancel invalidated. It reads false without a Space, when the
 * policies fail to load, and once `MAX_HOLD_MS` has passed, so the success screen never holds "Finish" for good.
 */
export const useIsCancelAwaitingServe = (safe: PolicySafe, roots: readonly string[]): boolean => {
  const spaceId = useCurrentSpaceId()
  const { currentData, isError } = useSpacePoliciesGetPendingPoliciesV1Query(
    { spaceId: spaceId ?? '', types: PENDING_POLICY_TYPES, includeGuardInstallation: true },
    { skip: !spaceId, pollingInterval: POLLING_INTERVAL },
  )
  const [isOverdue, setIsOverdue] = useState(false)

  useEffect(() => {
    const timeout = setTimeout(() => setIsOverdue(true), MAX_HOLD_MS)
    return () => clearTimeout(timeout)
  }, [])

  return !isError && !isOverdue && isCancelAwaitingServe(currentData ?? [], safe, roots)
}
