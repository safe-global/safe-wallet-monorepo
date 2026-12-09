/**
 * The Workspace notes that CGW serves a member, and a proposal whose note CGW fails to save.
 */
import type { Page } from '@playwright/test'
import type {
  SpaceProposedTransaction,
  WorkspaceNoteDto,
  WorkspaceNotesDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { gatewayRequest, type EmailSession } from '../fixtures/email-session'
import type { SeededSafe } from '../seed/safe'

/** The note on the transaction that CGW serves `session` in the Workspace, or undefined when it serves none */
export async function workspaceNoteOf(
  session: EmailSession,
  workspaceId: string,
  safe: SeededSafe,
  safeTxHash: string,
): Promise<WorkspaceNoteDto | undefined> {
  const query = new URLSearchParams({ chainId: String(safe.context.chainId), safeTxHashes: safeTxHash })
  const { notes } = (await gatewayRequest(
    session,
    'GET',
    `/v1/spaces/${workspaceId}/transactions/notes?${query}`,
  )) as WorkspaceNotesDto
  return notes.find((note) => note.safeTxHash.toLowerCase() === safeTxHash.toLowerCase())
}

/**
 * CGW proposes the page's Workspace proposals as usual, but answers as for a note it could not save once the
 * transaction was proposed, which the stack cannot make happen.
 */
export async function failToSaveProposalNotes(page: Page): Promise<void> {
  await page.route('**/v1/spaces/*/transactions/*/*/propose', async (route) => {
    const response = await route.fetch()
    if (!response.ok()) return route.fulfill({ response })
    const proposed = (await response.json()) as SpaceProposedTransaction
    await route.fulfill({ response, json: { ...proposed, workspaceNote: null } })
  })
}
