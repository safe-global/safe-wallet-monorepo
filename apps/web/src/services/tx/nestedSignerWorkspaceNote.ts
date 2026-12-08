import type { WorkspaceNoteProposal } from '@/features/tx-notes/public/types'
import { createNestedChildRegistry } from './nestedChildRegistry'

const workspaceNoteRegistry = createNestedChildRegistry<WorkspaceNoteProposal>()

// Exposes the child flow's Workspace note to the nested Safe wallet, which proposes the child as `nestedTransaction`
export const withChildWorkspaceNote = workspaceNoteRegistry.withChild

export const getChildWorkspaceNote = workspaceNoteRegistry.get
