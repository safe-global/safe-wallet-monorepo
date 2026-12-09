import { useMemo, useRef, type ReactElement, type ReactNode } from 'react'
import { WorkspaceNoteDraftContext, type WorkspaceNoteDraft } from '../hooks/useWorkspaceNoteDraft'

/** Holds the Review step's note until the proposal, one per tx flow; static, since a lazy one would delay the flow */
const WorkspaceNoteDraftProvider = ({ children }: { children: ReactNode }): ReactElement => {
  const draft = useRef('')

  const value = useMemo<WorkspaceNoteDraft>(
    () => ({
      getDraft: () => draft.current,
      setDraft: (text) => {
        draft.current = text
      },
    }),
    [],
  )

  return <WorkspaceNoteDraftContext.Provider value={value}>{children}</WorkspaceNoteDraftContext.Provider>
}

export default WorkspaceNoteDraftProvider
