import { FEATURES } from '@safe-global/utils/utils/chains'
import { useHasFeature } from '@/hooks/useChains'
import { useCurrentSpaceId } from '@/features/spaces/public/hooks/useCurrentSpaceId'
import { useSpaceFeatureGrant } from '@/features/spaces/public/hooks/useSpaceFeatureGrant'
import { WORKSPACE_NOTES_ENTITLEMENT } from '../../constants'

/** Whether the open Safe's Workspace is on a plan with notes; undefined with notes off, where no plan can be read, or while unknown */
export const useIsWorkspacePro = (): boolean | undefined => {
  const isEnabled = useHasFeature(FEATURES.WORKSPACE_NOTES) === true
  const spaceId = useCurrentSpaceId()
  const { isGranted, hasBillingSpace } = useSpaceFeatureGrant(isEnabled ? spaceId : null, WORKSPACE_NOTES_ENTITLEMENT)
  return hasBillingSpace ? isGranted : undefined
}
