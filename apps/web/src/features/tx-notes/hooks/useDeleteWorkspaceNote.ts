import { useCallback } from 'react'
import { useSpaceTransactionsDeleteNoteV1Mutation } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { logError } from '@/services/exceptions'
import { useAppDispatch } from '@/store'
import { showNotification } from '@/store/notificationsSlice'
import type { WorkspaceNoteRef } from '../public/hooks/useWorkspaceNote'

/** Deletes a Workspace note, with an error toast when CGW refuses */
export const useDeleteWorkspaceNote = (): ((noteRef: WorkspaceNoteRef) => Promise<void>) => {
  const [deleteNote] = useSpaceTransactionsDeleteNoteV1Mutation()
  const dispatch = useAppDispatch()

  return useCallback(
    async (noteRef: WorkspaceNoteRef) => {
      try {
        await deleteNote(noteRef).unwrap()
      } catch (error) {
        logError(ErrorCodes._823, error)
        dispatch(
          showNotification({
            message: 'The note could not be deleted. Its delete window may have passed.',
            variant: 'error',
            groupKey: 'workspace-note-delete-failed',
          }),
        )
      }
    },
    [deleteNote, dispatch],
  )
}
