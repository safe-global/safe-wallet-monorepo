import { useCallback } from 'react'
import { Controller, useForm } from 'react-hook-form'
import WorkspaceNoteField from '@safe-global/views/features/tx-notes/components/WorkspaceNoteField'
import { MODALS_EVENTS } from '@/services/analytics/events/modals'
import { trackEvent } from '@/services/analytics'
import { AppRoutes } from '@/config/routes'
import { WORKSPACE_NOTE_DELETE_WINDOW_MINUTES, WORKSPACE_NOTE_MAX_LENGTH } from '../../constants'
import { getPlansHref } from '../../utils'
import type { WorkspaceNoteAccessState } from '../../types'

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
          plansHref={getPlansHref(spaceId)}
          exploreHref={AppRoutes.welcome.spaces}
          membersHref={{ pathname: AppRoutes.spaces.members, query: spaceId ? { spaceId } : undefined }}
          workspaceName={workspaceName}
          planName={planName}
          outsideSigners={outsideSigners}
        />
      )}
    />
  )
}
