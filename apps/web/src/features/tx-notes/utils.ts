import type { LinkProps } from 'next/link'
import type { WorkspaceNoteDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { AppRoutes } from '@/config/routes'
import { withSpaceId } from '@/hooks/useUrlSpaceId'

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
