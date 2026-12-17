import { useRef, useState } from 'react'
import { cgwApi as spacesApi, useSpaceSettingsUpdateV1Mutation } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { Errors, logError } from '@/services/exceptions'
import { isElevationRequiredError } from '@/features/oidc-auth/public/utils/elevation'
import { useAppDispatch } from '@/store'
import { showNotification } from '@/store/notificationsSlice'
import { getRtkQueryErrorMessage } from '@/utils/rtkQuery'

export type CurrencyChange = {
  selected: string
  isChanged: boolean
  isConfirming: boolean
  /** Why the last save failed, for the admin */
  saveError?: string
  isSaving: boolean
  select: (code: string) => void
  cancel: () => void
  openConfirmation: () => void
  closeConfirmation: () => void
  confirm: () => Promise<void>
}

/** The admin's pending choice of currency, its confirmation dialog and the save. */
export const useCurrencyChange = (spaceId: string, current: string): CurrencyChange => {
  const dispatch = useAppDispatch()
  const [pending, setPending] = useState<string>()
  const [isConfirming, setIsConfirming] = useState(false)
  const [saveError, setSaveError] = useState<string>()
  const [updateSettings, { isLoading: isSaving }] = useSpaceSettingsUpdateV1Mutation()
  // A ref, not isSaving: a second click can land before the re-render that disables the button
  const isSavingRef = useRef(false)
  const selected = pending ?? current

  const closeConfirmation = () => {
    setIsConfirming(false)
    setSaveError(undefined)
  }

  const confirm = async () => {
    if (isSavingRef.current) {
      return
    }
    isSavingRef.current = true
    const result = await updateSettings({ spaceId, updateSpaceSettingsDto: { currency: selected } })
    isSavingRef.current = false
    // The client retries after a verified step-up, so this error means the user closed the step-up dialog.
    if (isElevationRequiredError(result.error)) {
      return
    }
    if (result.error) {
      logError(Errors._662, result.error)
      setSaveError(getRtkQueryErrorMessage(result.error))
      return
    }
    // The settings refetch lands later; without this the old currency shows until it does
    dispatch(spacesApi.util.updateQueryData('spaceSettingsGetV1', { spaceId }, () => result.data))
    setPending(undefined)
    closeConfirmation()
    dispatch(
      showNotification({
        message: `Workspace currency is now ${selected}`,
        variant: 'success',
        groupKey: 'workspace-currency-changed',
      }),
    )
  }

  return {
    selected,
    isChanged: selected !== current,
    isConfirming,
    saveError,
    isSaving,
    select: setPending,
    cancel: () => setPending(undefined),
    openConfirmation: () => setIsConfirming(true),
    closeConfirmation,
    confirm,
  }
}
