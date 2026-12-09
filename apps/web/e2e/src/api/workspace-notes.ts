/**
 * The Workspace notes that CGW serves a member.
 */
import type { WorkspaceNoteDto, WorkspaceNotesDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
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
