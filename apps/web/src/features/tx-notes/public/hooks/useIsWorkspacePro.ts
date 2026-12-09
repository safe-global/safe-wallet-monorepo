import { FEATURES } from '@safe-global/utils/utils/chains'
import { useHasFeature } from '@/hooks/useChains'
import { useIsSafeProEnabled } from '@/hooks/useIsSafeProEnabled'
import { useAppSelector } from '@/store'
import { isAuthenticated } from '@/store/authSlice'
import { useCurrentSpaceId } from '@/features/spaces/public/hooks/useCurrentSpaceId'
import { useSpaceFeatureGrant } from '@/features/spaces/public/hooks/useSpaceFeatureGrant'
import { WORKSPACE_NOTES_ENTITLEMENT } from '../../constants'

/** Whether the open Safe's Workspace is on a plan with notes; undefined outside a Workspace, signed out, with Safe Pro or notes off, or while unknown */
export const useIsWorkspacePro = (): boolean | undefined => {
  const isEnabled = useHasFeature(FEATURES.WORKSPACE_NOTES) === true
  const spaceId = useCurrentSpaceId()
  const isSignedIn = useAppSelector(isAuthenticated)
  const isSafePro = useIsSafeProEnabled()
  const { isGranted } = useSpaceFeatureGrant(isEnabled ? spaceId : null, WORKSPACE_NOTES_ENTITLEMENT)
  return isEnabled && isSafePro && spaceId && isSignedIn ? isGranted : undefined
}
