/** The CGW entitlement that lets a Workspace's members write and read its notes */
export const WORKSPACE_NOTES_ENTITLEMENT = 'workspace_notes'

/** CGW's default `SPACES_TRANSACTION_NOTES_DELETE_WINDOW_SECONDS`; CGW enforces the window, this only shows it */
export const WORKSPACE_NOTE_DELETE_WINDOW_MINUTES = 10

export const WORKSPACE_NOTE_DELETE_WINDOW_MS = WORKSPACE_NOTE_DELETE_WINDOW_MINUTES * 60 * 1000

export const WORKSPACE_NOTE_MAX_LENGTH = 280
