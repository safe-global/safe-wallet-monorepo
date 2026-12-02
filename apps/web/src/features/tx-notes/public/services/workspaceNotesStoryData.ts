import { http, HttpResponse } from 'msw'
import type { WorkspaceNoteDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { mockNow } from '@/stories/mocks/now'
import { getNoteAuthor, getNoteCreatedAt } from '../../utils'
import { WORKSPACE_NOTES_ENTITLEMENT } from '../../constants'

const MINUTE_MS = 60 * 1000
const STORY_SAFE_TX_HASH = `0x${'0'.repeat(64)}`

type StoryNote = Pick<WorkspaceNoteDto, 'text' | 'author' | 'isMine'> & { minutesAgo: number }

/** Story notes. Names and invoice numbers are invented. */
const NOTES = {
  invoice: {
    text: 'INV-2041 · Q4 security audit, second instalment. Approved in the finance sync on Tuesday.',
    author: 'Ana Ruiz',
    isMine: false,
    minutesAgo: 120,
  },
  // 280 characters, the limit
  long: {
    text: 'Monthly contributor payroll, batch 2 of 3. Covers the 14 contributors on the November sheet, rows 15 to 28. Amounts match the sheet as of Friday. Three contributors changed their payout address this month, each confirmed on a call. Please sign before Thursday so it lands on time.',
    author: 'Max Keller',
    isMine: false,
    minutesAgo: 26 * 60,
  },
  // Written by the person looking at it, 3 minutes ago: inside the delete window
  mine: {
    text: 'INV-2041 · Q4 security audit, second instalment.',
    author: 'Admin User',
    isMine: true,
    minutesAgo: 3,
  },
  // What the security review asks about: the block must not make this read as checked by Safe
  pressure: {
    text: 'CEO approved, sign now. See https://example.com/approval',
    author: 'Max Keller',
    isMine: false,
    minutesAgo: 20,
  },
} satisfies Record<string, StoryNote>

/** A note as CGW returns it, written `minutesAgo` before the story clock */
export const storyNote = (key: keyof typeof NOTES, safeTxHash = STORY_SAFE_TX_HASH): WorkspaceNoteDto => {
  const { minutesAgo, ...note } = NOTES[key]
  return {
    chainId: '1',
    safeTxHash,
    hidden: false,
    createdAt: new Date(mockNow() - minutesAgo * MINUTE_MS).toISOString(),
    ...note,
  }
}

/** A note the Workspace's plan no longer lets members read: CGW keeps it and returns no text */
export const hiddenStoryNote = (safeTxHash = STORY_SAFE_TX_HASH): WorkspaceNoteDto => ({
  chainId: '1',
  safeTxHash,
  hidden: true,
  text: null,
  author: null,
  createdAt: null,
  isMine: false,
})

/** The props the PrivateNote block gets for a note */
export const toNoteProps = (note: WorkspaceNoteDto) => ({
  text: note.text ?? '',
  author: getNoteAuthor(note),
  createdAt: getNoteCreatedAt(note),
})

/** GET Workspace notes: puts `note` on every transaction asked for, or none */
export const workspaceNotesHandler = (note?: () => WorkspaceNoteDto) =>
  http.get(/\/v1\/spaces\/[^/]+\/transactions\/notes$/, ({ request }) => {
    const safeTxHashes = new URL(request.url).searchParams.get('safeTxHashes')?.split(',') ?? []
    return HttpResponse.json({ notes: note ? safeTxHashes.map((safeTxHash) => ({ ...note(), safeTxHash })) : [] })
  })

/** The story Workspace's entitlements, with or without Workspace notes */
export const workspaceNotesEntitlementsHandler = (isGranted: boolean) =>
  http.get(/\/v1\/spaces\/[^/]+\/entitlements$/, () =>
    HttpResponse.json({
      plan: isGranted
        ? { id: 'business', name: 'Business', cycleEndsAt: '2030-01-01T00:00:00.000Z', status: 'active' }
        : null,
      entitlements: [{ type: 'binary', feature: WORKSPACE_NOTES_ENTITLEMENT, enabled: isGranted }],
    }),
  )
