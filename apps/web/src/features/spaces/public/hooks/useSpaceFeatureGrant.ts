import { useSpaceEntitlements } from '../../hooks/billing/useSpaceEntitlements'
import { useBillingSpaceId } from '../../hooks/billing/useBillingSpaceId'

export type SpaceFeatureGrant = {
  /** Undefined while the entitlements load or after they failed to load */
  isGranted: boolean | undefined
  planName: string | undefined
}

/** Whether the Workspace's plan grants `feature`. False when no plan can be read: signed out, SAFE_PRO off, no Workspace. */
export const useSpaceFeatureGrant = (spaceId: string | null, feature: string): SpaceFeatureGrant => {
  const billingSpaceId = useBillingSpaceId(spaceId)
  const { isEntitled, isLoading, isUninitialized, isError, plan } = useSpaceEntitlements(spaceId)

  if (!billingSpaceId) return { isGranted: false, planName: undefined }
  if (isLoading || isUninitialized || isError) return { isGranted: undefined, planName: undefined }
  return { isGranted: isEntitled(feature), planName: plan?.name ?? undefined }
}
