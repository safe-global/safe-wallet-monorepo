import { createContext, useCallback, useContext } from 'react'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { useHasFeature } from '@/hooks/useChains'
import { useCurrentSpaceId } from '@/features/spaces/public/hooks/useCurrentSpaceId'
import type { WorkspaceNoteProposal } from '../types'

export type WorkspaceNoteDraft = {
  getDraft: () => string
  setDraft: (text: string) => void
}

export const WorkspaceNoteDraftContext = createContext<WorkspaceNoteDraft>({
  getDraft: () => '',
  setDraft: () => {},
})

/** The note being written in the current tx flow; outside a flow it reads empty and drops writes */
export const useWorkspaceNoteDraft = (): WorkspaceNoteDraft => useContext(WorkspaceNoteDraftContext)

/** Reads the note to send at proposal time; undefined with the flag off, outside a Workspace, or when empty */
export const useGetWorkspaceNoteProposal = (): (() => WorkspaceNoteProposal | undefined) => {
  const isEnabled = useHasFeature(FEATURES.WORKSPACE_NOTES) === true
  const spaceId = useCurrentSpaceId()
  const { getDraft } = useWorkspaceNoteDraft()

  return useCallback(() => {
    const text = getDraft().trim()
    return isEnabled && spaceId && text ? { spaceId, text } : undefined
  }, [isEnabled, spaceId, getDraft])
}
