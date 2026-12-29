import type { LinkProps } from 'next/link'
import type { WorkspaceNoteDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { AppRoutes } from '@/config/routes'
import { withSpaceId } from '@/hooks/useUrlSpaceId'
import { MixpanelEventParams, UpgradeFeature, type UpgradeLocation } from '@/services/analytics/mixpanel-events'

/** "You" for the caller's own note; undefined once the author has left the Workspace */
export const getNoteAuthor = (note: WorkspaceNoteDto): string | undefined =>
  note.isMine ? 'You' : (note.author ?? undefined)

export const getNoteCreatedAt = (note: WorkspaceNoteDto): number | undefined => {
  const createdAt = note.createdAt ? Date.parse(note.createdAt) : Number.NaN
  return Number.isNaN(createdAt) ? undefined : createdAt
}

export const getPlansHref = (spaceId: string | null | undefined): LinkProps['href'] => ({
  pathname: AppRoutes.spaces.plans,
  query: withSpaceId({}, spaceId),
})

/** The properties of every Workspace note event, without Workspace Pro where it is unknown: never the note's text or the Safe's address */
export const noteEventProps = (chainId: string, isWorkspacePro: boolean | undefined) => ({
  [MixpanelEventParams.CHAIN_ID]: chainId,
  ...(isWorkspacePro !== undefined && { [MixpanelEventParams.WORKSPACE_PRO]: isWorkspacePro }),
})

/** A locked note field or hidden note: shown to a Workspace whose plan has no notes, or to a Safe outside any Workspace */
export const notesUpgradePrompt = (
  location: UpgradeLocation,
  chainId: string,
  isWorkspacePro: boolean | undefined,
) => ({
  [MixpanelEventParams.FEATURE]: UpgradeFeature.WORKSPACE_NOTES,
  [MixpanelEventParams.LOCATION]: location,
  ...noteEventProps(chainId, isWorkspacePro),
})
