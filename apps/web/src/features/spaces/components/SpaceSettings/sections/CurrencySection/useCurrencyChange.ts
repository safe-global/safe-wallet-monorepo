import { useRef, useState } from 'react'
import { useSpaceSettingsUpdateV1Mutation } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { isElevationRequiredError } from '@/features/oidc-auth/public/utils/elevation'
import { useAppDispatch } from '@/store'
import { showNotification } from '@/store/notificationsSlice'

export type CurrencyChange = {
  selected: string
  isChanged: boolean
  isConfirming: boolean
  saveFailed: boolean
  isSaving: boolean
  select: (code: string) => void
  cancel: () => void
  openConfirmation: () => void
  closeConfirmation: () => void
  confirm: () => Promise<void>
}

/**
 * The admin's pending choice of currency, its confirmation dialog and the save.
 *
 * Args:
 *   spaceId: The Workspace.
 *   current: Its saved currency.
 *
 * Returns:
 *   The selected currency, whether it differs from the saved one, the dialog and save state,
 *   and the handlers.
 */
export const useCurrencyChange = (spaceId: string, current: string): CurrencyChange => {
  const dispatch = useAppDispatch()
  const [pending, setPending] = useState<string>()
  const [isConfirming, setIsConfirming] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const [updateSettings, { isLoading: isSaving }] = useSpaceSettingsUpdateV1Mutation()
  // A ref, not isSaving: a second click can land before the re-render that disables the button
  const isSavingRef = useRef(false)
  const selected = pending ?? current

  const closeConfirmation = () => {
    setIsConfirming(false)
    setSaveFailed(false)
  }

  const confirm = async () => {
    if (isSavingRef.current) return
    isSavingRef.current = true
    const result = await updateSettings({ spaceId, updateSpaceSettingsDto: { currency: selected } })
    isSavingRef.current = false
    // The client retries after a verified step-up, so this error means the user closed the step-up dialog.
    if (isElevationRequiredError(result.error)) return
    if (result.error) {
      setSaveFailed(true)
      return
    }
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
    saveFailed,
    isSaving,
    select: setPending,
    cancel: () => setPending(undefined),
    openConfirmation: () => setIsConfirming(true),
    closeConfirmation,
    confirm,
  }
}
