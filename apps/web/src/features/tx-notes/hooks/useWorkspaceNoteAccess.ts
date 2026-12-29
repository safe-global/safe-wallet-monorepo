import { useMemo } from 'react'
import { useSpacesGetOneV1Query, type MemberDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { AddressInfo } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useAppSelector } from '@/store'
import { isAuthenticated } from '@/store/authSlice'
import { useCurrentSpaceId } from '@/features/spaces/public/hooks/useCurrentSpaceId'
import { useSpaceFeatureGrant } from '@/features/spaces/public/hooks/useSpaceFeatureGrant'
import { useSpaceMembersByStatus } from '@/features/spaces/public/hooks/useSpaceMembers'
import { useIsWorkspaceSessionPending } from '@/features/spaces/public/hooks/useSafeWorkspaceCheck'
import { WORKSPACE_NOTES_ENTITLEMENT } from '../constants'
import type { WorkspaceNoteAccessState } from '../types'

const DEFAULT_WORKSPACE_NAME = 'your Workspace'
const DEFAULT_PLAN_NAME = 'Free'

/** Owners no active member signs in with. A member's other wallets are unknown here, so they count as outside. */
export const countOutsideSigners = (owners: AddressInfo[], activeMembers: MemberDto[]): number => {
  // The caller is always an active member: none means the members have not loaded
  if (activeMembers.length === 0) {
    return 0
  }
  return owners.filter(
    (owner) => !activeMembers.some((member) => member.user.address && sameAddress(member.user.address, owner.value)),
  ).length
}

/** What the current user can do with a Workspace note on the open Safe; undefined until that is known. */
export const useWorkspaceNoteAccess = (): WorkspaceNoteAccessState | undefined => {
  const spaceId = useCurrentSpaceId()
  const isSignedIn = useAppSelector(isAuthenticated)
  const isSessionPending = useIsWorkspaceSessionPending()
  const { isGranted, isError: isGrantUnknown, planName } = useSpaceFeatureGrant(spaceId, WORKSPACE_NOTES_ENTITLEMENT)
  const { currentData: space } = useSpacesGetOneV1Query({ id: spaceId ?? '' }, { skip: !isSignedIn || !spaceId })
  const { activeMembers } = useSpaceMembersByStatus()
  const { safe } = useSafeInfo()

  const outsideSigners = useMemo(() => countOutsideSigners(safe.owners, activeMembers), [safe.owners, activeMembers])

  const details = {
    spaceId,
    workspaceName: space?.name ?? DEFAULT_WORKSPACE_NAME,
    planName: planName ?? DEFAULT_PLAN_NAME,
    outsideSigners,
  }

  if (!spaceId) {
    return { access: 'noWorkspace', ...details }
  }
  if (isSessionPending) {
    return undefined
  }
  if (!isSignedIn) {
    return { access: 'signedOut', ...details }
  }
  // CGW checks the plan before it proposes, and a refused note is proposed without it
  if (isGrantUnknown) {
    return { access: 'ready', ...details }
  }
  if (isGranted === undefined) {
    return undefined
  }
  return { access: isGranted ? 'ready' : 'lockedPlan', ...details }
}
