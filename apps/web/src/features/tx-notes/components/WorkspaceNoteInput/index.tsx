import { useCallback } from 'react'
import { Controller, useForm } from 'react-hook-form'
import WorkspaceNoteField from '@safe-global/views/features/tx-notes/components/WorkspaceNoteField'
import { MODALS_EVENTS } from '@/services/analytics/events/modals'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { UpgradeLocation } from '@/services/analytics/mixpanel-events'
import { useTrackOnce } from '@/services/analytics/useTrackOnce'
import { trackEvent } from '@/services/analytics'
import useChainId from '@/hooks/useChainId'
import { AppRoutes } from '@/config/routes'
import { WORKSPACE_NOTE_DELETE_WINDOW_MINUTES, WORKSPACE_NOTE_MAX_LENGTH } from '../../constants'
import type { WorkspaceNoteAccessState } from '../../types'
import { notesUpgradePrompt } from '../../utils'
import { trackNotesUpgradeClick } from '../../services/noteTracking'
import { useIsWorkspacePro } from '../../public/hooks/useIsWorkspacePro'

export default function WorkspaceNoteInput({
  onChange,
  accessState,
  defaultValue = '',
}: {
  onChange: (note: string) => void
  accessState: WorkspaceNoteAccessState
  defaultValue?: string
}) {
  const { access, spaceId, workspaceName, planName, outsideSigners } = accessState
  const chainId = useChainId()
  const isWorkspacePro = useIsWorkspacePro()
  const prompt = notesUpgradePrompt(UpgradeLocation.TX_FLOW_NOTE, chainId, isWorkspacePro)
  const isUpgradePrompt = access === 'noWorkspace' || (access === 'lockedPlan' && isWorkspacePro === false)
  useTrackOnce(SAFE_PRO_EVENTS.UPGRADE_PROMPT_VIEWED, prompt, isUpgradePrompt)
  const {
    control,
    watch,
    reset,
    formState: { isDirty },
  } = useForm<{ note: string }>({
    defaultValues: { note: defaultValue },
  })

  const note = watch('note') || ''

  const onFocus = useCallback(() => {
    // Reset the isDirty state when the user focuses on the input
    reset({ note })
  }, [reset, note])

  const onBlur = useCallback(() => {
    if (isDirty && note.length > 0) {
      trackEvent(MODALS_EVENTS.SUBMIT_WORKSPACE_NOTE)
    }
  }, [isDirty, note])

  return (
    <Controller
      name="note"
      control={control}
      render={({ field }) => (
        <WorkspaceNoteField
          access={access}
          name={field.name}
          value={field.value || ''}
          maxLength={WORKSPACE_NOTE_MAX_LENGTH}
          deleteWindowMinutes={WORKSPACE_NOTE_DELETE_WINDOW_MINUTES}
          onChange={(e) => {
            const limitedValue = e.target.value.slice(0, WORKSPACE_NOTE_MAX_LENGTH)
            field.onChange(limitedValue)
            onChange(limitedValue)
          }}
          onFocus={onFocus}
          onBlur={() => {
            field.onBlur()
            onBlur()
          }}
          upgradeHref={isUpgradePrompt ? AppRoutes.welcome.spaces : undefined}
          onUpgradeClick={() => trackNotesUpgradeClick(prompt)}
          membersHref={{ pathname: AppRoutes.spaces.members, query: spaceId ? { spaceId } : undefined }}
          workspaceName={workspaceName}
          planName={planName}
          outsideSigners={outsideSigners}
        />
      )}
    />
  )
}
