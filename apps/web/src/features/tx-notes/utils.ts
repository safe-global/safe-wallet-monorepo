import type { LinkProps } from 'next/link'
import { format } from 'date-fns'
import type { WorkspaceNoteDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { AppRoutes } from '@/config/routes'

/** "You" for the caller's own note; undefined once the author has left the Workspace */
export const getNoteAuthor = (note: WorkspaceNoteDto): string | undefined =>
  note.isMine ? 'You' : (note.author ?? undefined)

export const getNoteCreatedAt = (note: WorkspaceNoteDto): number | undefined => {
  const createdAt = note.createdAt ? Date.parse(note.createdAt) : Number.NaN
  return Number.isNaN(createdAt) ? undefined : createdAt
}

/** "11 Nov, 09:40", as in the Workspace queue */
export const formatNoteDate = (timestamp: number): string => format(timestamp, 'd MMM, HH:mm')

export const getPlansHref = (spaceId: string | null | undefined): LinkProps['href'] => ({
  pathname: AppRoutes.spaces.plans,
  query: spaceId ? { spaceId } : undefined,
})
