import { skipToken } from '@reduxjs/toolkit/query'
import { useAppSelector } from '@/store'
import { isAuthenticated } from '@/store/authSlice'
import { usePoliciesGetConfigurationRequestV1Query } from '@/store/api/gateway/spacePolicies'
import type { PolicyConfiguration, PolicyGuardTarget } from '@/features/policy-guard/public/types'
import { useCurrentSpaceId } from '../../../public/hooks/useCurrentSpaceId'

type StoredConfigurationRequest = {
  /** Undefined while loading, and when CGW serves none: no root, no Workspace, no session, or nothing stored. */
  configurations?: PolicyConfiguration[]
  isLoading: boolean
}

/** The configurations CGW stores behind `root` for a Safe of the Workspace in the URL. */
export const useStoredConfigurationRequest = (
  { chainId, safeAddress }: PolicyGuardTarget,
  root: string | undefined,
): StoredConfigurationRequest => {
  const spaceId = useCurrentSpaceId()
  const isSignedIn = useAppSelector(isAuthenticated)
  const canRead = !!root && !!spaceId && isSignedIn && !!chainId && !!safeAddress

  const { currentData, isFetching } = usePoliciesGetConfigurationRequestV1Query(
    canRead ? { spaceId, chainId, safeAddress, root } : skipToken,
  )

  return { configurations: currentData?.configurations, isLoading: isFetching && !currentData }
}
