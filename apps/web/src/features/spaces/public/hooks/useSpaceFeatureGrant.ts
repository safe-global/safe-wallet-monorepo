import { useSpaceEntitlements } from '../../hooks/billing/useSpaceEntitlements'
import { useBillingSpaceId } from '../../hooks/billing/useBillingSpaceId'

export type SpaceFeatureGrant = {
  /** Undefined while the entitlements load or after they failed to load */
  isGranted: boolean | undefined
  /** The entitlements failed to load, so the grant is unknown */
  isError: boolean
  planName: string | undefined
}

/** Whether the Workspace's plan grants `feature`. False when no plan can be read: signed out, SAFE_PRO off, no Workspace. */
export const useSpaceFeatureGrant = (spaceId: string | null, feature: string): SpaceFeatureGrant => {
  const billingSpaceId = useBillingSpaceId(spaceId)
  const { isEntitled, isLoading, isUninitialized, isError, plan } = useSpaceEntitlements(spaceId)

  if (!billingSpaceId) return { isGranted: false, isError: false, planName: undefined }
  if (isError) return { isGranted: undefined, isError: true, planName: undefined }
  if (isLoading || isUninitialized) return { isGranted: undefined, isError: false, planName: undefined }
  return { isGranted: isEntitled(feature), isError: false, planName: plan?.name ?? undefined }
}
