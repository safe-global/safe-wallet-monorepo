/** What the proposer can do with the note field; `lockedPlan` is a Workspace whose plan has no notes */
export type WorkspaceNoteAccess = 'ready' | 'signedOut' | 'lockedPlan' | 'noWorkspace'

export type WorkspaceNoteAccessState = {
  access: WorkspaceNoteAccess
  spaceId: string | null
  workspaceName: string
  planName: string
  /** Signers of the Safe who are not active members of the Workspace, and so never see the note */
  outsideSigners: number
}
