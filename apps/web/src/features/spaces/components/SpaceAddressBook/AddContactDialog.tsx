import { Alert, AlertDescription, AlertSeverityIcon } from '@safe-global/views/components/ui/alert'
import { Button } from '@safe-global/views/components/ui/button'
import { Plus } from 'lucide-react'
import { cn } from '@safe-global/views/utils/cn'
import { useDarkMode } from '@/hooks/useDarkMode'
import { Controller, FormProvider, useForm } from 'react-hook-form'
import ModalDialog from '@/components/common/ModalDialog'
import DialogActions from '@/components/common/DialogActions'
import { useState, type ReactNode } from 'react'
import AddressInput from '@/components/common/AddressInput'
import NameInput from '@/components/common/NameInput'
import { ADDRESS_BOOK_NAME_MAX_LENGTH, NAME_MIN_LENGTH, sanitizeName } from '@safe-global/utils/validation/names'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import NetworkMultiSelectorInput from '@/components/common/NetworkSelector/NetworkMultiSelectorInput'
import useChains from '@/hooks/useChains'
import { DEFAULT_MAINNET_CHAIN_ID } from '@/config/constants'
import { useCurrentSpaceId } from '../../public/hooks/useCurrentSpaceId'
import { showNotification } from '@/store/notificationsSlice'
import { useAppDispatch } from '@/store'
import { getRtkQueryErrorMessage } from '@/utils/rtkQuery'
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query'
import type { SerializedError } from '@reduxjs/toolkit'
import { isElevationRequiredError } from '@/features/oidc-auth/public/utils/elevation'
import type { WorkspaceTag } from '@safe-global/views/features/spaces/components/AddressBookV2/types'
import { tagNamesOf } from '../SpaceAddressBookV2/utils'
import TagsField from './TagsField'

export type ContactField = {
  name: string
  address: string
  networks: Chain[]
  /** Workspace tag ids. */
  tags: number[]
}

export type AddContactItem = {
  name: string
  address: string
  chainIds: string[]
  tags?: string[]
}

export type ContactPrefill = { address: string; chainIds: string[] }

/** `lg` in the v2 address book toolbar; the v1 page keeps `action`. */
export type TriggerSize = 'action' | 'lg'

type AddContactDialogProps = {
  triggerLabel: string
  triggerSize?: TriggerSize
  dialogTitle: string
  submitLabel?: string
  intro?: ReactNode
  successMessage: string
  successGroupKey: string
  submit: (item: AddContactItem, spaceId: string) => Promise<{ error?: unknown }>
  onSubmitStart?: () => void
  onSuccess?: () => void
  validateCharset?: boolean
  /** Shows the Tags field. */
  workspaceTags?: WorkspaceTag[]
  onTagLimitReached?: () => void
  prefill?: ContactPrefill
  /** Makes the dialog triggerless: it opens on mount and the caller unmounts it here. */
  onClose?: () => void
}

const AddContactDialog = ({
  triggerLabel,
  triggerSize = 'action',
  dialogTitle,
  submitLabel = 'Add contact',
  intro,
  successMessage,
  successGroupKey,
  submit,
  onSubmitStart,
  onSuccess,
  validateCharset = false,
  workspaceTags,
  onTagLimitReached,
  prefill,
  onClose,
}: AddContactDialogProps) => {
  const [open, setOpen] = useState(!!onClose)
  const [error, setError] = useState<string>()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { configs: allNetworks } = useChains()
  const dispatch = useAppDispatch()
  const spaceId = useCurrentSpaceId()
  const isDarkMode = useDarkMode()

  // Contacts are chain-agnostic, so resolve ENS names on mainnet regardless of the connected chain
  const ensChain = allNetworks.find((chain) => chain.chainId === String(DEFAULT_MAINNET_CHAIN_ID))

  const defaultValues = {
    name: '',
    address: prefill?.address ?? '',
    networks: prefill ? allNetworks.filter((chain) => prefill.chainIds.includes(chain.chainId)) : allNetworks,
    tags: [],
  }

  const methods = useForm<ContactField>({
    mode: 'onChange',
    defaultValues,
  })

  const { handleSubmit, formState, control, reset } = methods
  const { errors } = formState

  const handleClose = () => {
    setOpen(false)
    reset(defaultValues)
    setError('')
    onClose?.()
  }

  const handleOpen = () => {
    setOpen(true)
    reset(defaultValues)
    setError('')
  }

  const onSubmit = handleSubmit(async (data) => {
    setError(undefined)

    const item: AddContactItem = {
      name: validateCharset ? sanitizeName(data.name) : data.name,
      address: data.address,
      chainIds: data.networks.map((network) => network.chainId),
      ...(workspaceTags && data.tags.length > 0 && { tags: tagNamesOf(data.tags, workspaceTags) }),
    }

    try {
      setIsSubmitting(true)
      onSubmitStart?.()

      const result = await submit(item, spaceId ?? '')

      if (isElevationRequiredError(result.error)) {
        return
      }
      if (result.error) {
        const message = getRtkQueryErrorMessage(result.error as FetchBaseQueryError | SerializedError)
        setError(message)
        dispatch(showNotification({ message, variant: 'error', groupKey: `${successGroupKey}-error` }))
        return
      }

      onSuccess?.()

      dispatch(
        showNotification({
          message: successMessage,
          variant: 'success',
          groupKey: successGroupKey,
        }),
      )

      handleClose()
    } catch (error) {
      const message = getRtkQueryErrorMessage(error as FetchBaseQueryError | SerializedError)
      setError(message)
      dispatch(showNotification({ message, variant: 'error', groupKey: `${successGroupKey}-error` }))
    } finally {
      setIsSubmitting(false)
    }
  })

  return (
    <>
      {!onClose && (
        <Button size={triggerSize} onClick={handleOpen}>
          <Plus className="size-4 mr-1 text-badge-dot-success" />
          {triggerLabel}
        </Button>
      )}
      <ModalDialog open={open} onClose={handleClose} dialogTitle={dialogTitle} hideChainIndicator>
        <div className={cn('shadcn-scope', isDarkMode && 'dark')}>
          <FormProvider {...methods}>
            <form onSubmit={onSubmit}>
              <div className="px-6 py-4">
                <div className="flex flex-col gap-6">
                  {intro && <p className="text-muted-foreground text-sm">{intro}</p>}

                  {/* `hero` (66px) to match the AddressInput below, whose wrapper is min-height
                      66px — the default h-9 left the two fields visibly uneven. */}
                  <NameInput
                    name="name"
                    label="Name"
                    required
                    validateCharset={validateCharset}
                    minLength={validateCharset ? NAME_MIN_LENGTH : undefined}
                    maxLength={validateCharset ? ADDRESS_BOOK_NAME_MAX_LENGTH : undefined}
                    inputSize="hero"
                  />
                  <AddressInput name="address" label="Address or ENS" required showPrefix={false} chain={ensChain} />

                  <div>
                    <p className="mb-1 inline-flex items-center gap-1 text-sm font-bold">Networks</p>
                    <p className="text-muted-foreground mb-2 text-sm">
                      Add contact on all networks or only on specific ones of your choice.
                    </p>
                    <Controller
                      name="networks"
                      control={control}
                      render={({ field }) => (
                        <NetworkMultiSelectorInput
                          name="networks"
                          showSelectAll
                          value={field.value || []}
                          error={!!errors.networks}
                          helperText={errors.networks ? 'Select at least one network' : ''}
                        />
                      )}
                      rules={{ required: true }}
                    />
                  </div>

                  {workspaceTags && <TagsField workspaceTags={workspaceTags} onLimitReached={onTagLimitReached} />}
                </div>

                {error && (
                  <Alert variant="destructive" className="mt-4">
                    <AlertSeverityIcon variant="destructive" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
              </div>

              <DialogActions
                className="p-4 pt-0"
                onCancel={handleClose}
                cancelTestId="cancel-btn"
                confirmType="submit"
                confirmLabel={submitLabel}
                confirmDisabled={!formState.isValid || isSubmitting}
                confirmLoading={isSubmitting}
              />
            </form>
          </FormProvider>
        </div>
      </ModalDialog>
    </>
  )
}

export default AddContactDialog
