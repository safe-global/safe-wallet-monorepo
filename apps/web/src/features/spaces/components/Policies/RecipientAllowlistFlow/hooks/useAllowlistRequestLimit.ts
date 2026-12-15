import { useSpacePoliciesGetConfigurationRequestsUsageV1Query } from '@/store/api/gateway/spacePolicies'
import { useCurrentSpaceId } from '../../../../public/hooks/useCurrentSpaceId'

export type AllowlistRequestLimit = { status: 'loading' | 'error' | 'available' } | { status: 'reached'; limit: number }

/** Whether the Workspace may store one more request; it may not until CGW has said so. */
export const useAllowlistRequestLimit = (): AllowlistRequestLimit => {
  const spaceId = useCurrentSpaceId()
  const { currentData, isError } = useSpacePoliciesGetConfigurationRequestsUsageV1Query(
    { spaceId: spaceId ?? '' },
    { skip: !spaceId, refetchOnMountOrArgChange: true },
  )

  if (!spaceId || isError) return { status: 'error' }
  if (!currentData) return { status: 'loading' }
  return currentData.stored >= currentData.limit
    ? { status: 'reached', limit: currentData.limit }
    : { status: 'available' }
}
