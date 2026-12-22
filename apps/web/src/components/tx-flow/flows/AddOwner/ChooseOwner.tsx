import { Button } from '@safe-global/views/components/ui/button'
import { Separator } from '@safe-global/views/components/ui/separator'
import { Spinner } from '@safe-global/views/components/ui/spinner'
import { Typography } from '@safe-global/views/components/ui/typography'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@safe-global/views/components/ui/select'
import { useForm, FormProvider, Controller } from 'react-hook-form'

import AddressBookInput from '@/components/common/AddressBookInput'
import { useSafeShieldForAddressPoisoning } from '@/features/safe-shield/public/hooks/useSafeShield'
import NameInput from '@/components/common/NameInput'
import { useAddressResolver } from '@/hooks/useAddressResolver'
import useSafeInfo from '@/hooks/useSafeInfo'
import {
  uniqueAddress,
  addressIsNotCurrentSafe,
  addressIsNotReserved,
  validateThreshold,
} from '@safe-global/utils/utils/validation'
import { getContractErrorMessage } from '@safe-global/utils/services/exceptions/contractErrors'
import type { AddOwnerFlowProps } from '.'
import type { ReplaceOwnerFlowProps } from '../ReplaceOwner'
import TxCard, { TxCardActions } from '@safe-global/views/components/tx-flow/common/TxCard'
import InfoIcon from '@safe-global/views/assets/images/notifications/info.svg'
import commonCss from '@safe-global/views/components/tx-flow/common/styles.module.css'
import { TOOLTIP_TITLES } from '@safe-global/views/components/tx-flow/common/constants'
import EthHashInfo from '@/components/common/EthHashInfo'
import { maybePlural } from '@safe-global/utils/utils/formatters'

type FormData = Pick<AddOwnerFlowProps | ReplaceOwnerFlowProps, 'newOwner' | 'threshold'>

export enum ChooseOwnerMode {
  REPLACE,
  ADD,
}

export const ChooseOwner = ({
  params,
  onSubmit,
  mode,
}: {
  params: AddOwnerFlowProps | ReplaceOwnerFlowProps
  onSubmit: (data: FormData) => void
  mode: ChooseOwnerMode
}) => {
  const { safe, safeAddress } = useSafeInfo()

  const formMethods = useForm<FormData>({
    defaultValues: params,
    mode: 'onChange',
  })
  const { handleSubmit, formState, watch, control } = formMethods
  const isValid = Object.keys(formState.errors).length === 0 // do not use formState.isValid because names can be empty

  // Inline validation for the GS204/GS203 on-chain reverts (WA-3005 Bucket A):
  // duplicate signer, the Safe itself, and reserved (zero/sentinel) addresses
  // are blocked here so they never reach signing.
  const notAlreadyOwner = uniqueAddress(
    safe.owners.map((owner) => owner.value),
    getContractErrorMessage('GS204'),
  )
  const notCurrentSafe = addressIsNotCurrentSafe(safeAddress)
  const notReserved = addressIsNotReserved()
  const combinedValidate = (address: string) =>
    notAlreadyOwner(address) || notCurrentSafe(address) || notReserved(address)

  const address = watch('newOwner.address')

  // Copilot address-poisoning check for the new owner (poisoning-only entry in the recipient card)
  useSafeShieldForAddressPoisoning([address])

  const { name, ens, resolving } = useAddressResolver(address)

  // Address book, ENS
  const fallbackName = name || ens

  const onFormSubmit = handleSubmit((formData: FormData) => {
    onSubmit({
      ...formData,
      newOwner: {
        ...formData.newOwner,
        name: formData.newOwner.name || fallbackName,
      },
      threshold: formData.threshold,
    })
  })

  const newNumberOfOwners = safe.owners.length + (!params.removedOwner ? 1 : 0)

  // Derived rather than read from RHF: the owner set can change on-chain while
  // the flow is open, which does not re-run the threshold field's validation.
  const thresholdError = validateThreshold(watch('threshold'), newNumberOfOwners)

  return (
    <TxCard>
      <FormProvider {...formMethods}>
        <form onSubmit={onFormSubmit} className={commonCss.form}>
          {params.removedOwner && (
            <>
              <Typography variant="paragraph-small" className="block mb-2">
                {params.removedOwner &&
                  'Review the signer you want to replace in the active Safe account, then specify the new signer you want to replace it with:'}
              </Typography>
              <div className="my-6">
                <Typography color="muted" variant="paragraph-small" className="block mb-2">
                  Current signer
                </Typography>
                <EthHashInfo address={params.removedOwner.address} showCopyButton shortAddress={false} hasExplorer />
              </div>
            </>
          )}

          <div className="mb-7 w-full">
            <NameInput
              inputSize="hero"
              label="New signer"
              name="newOwner.name"
              placeholder={fallbackName || 'Signer name'}
              InputLabelProps={{ shrink: true }}
              InputProps={{
                endAdornment: resolving && <Spinner className="size-5" />,
              }}
            />
          </div>

          <div className="mb-7 w-full">
            <AddressBookInput
              name="newOwner.address"
              label="Signer address or ENS"
              validate={combinedValidate}
              required
            />
          </div>

          <Separator bleed="6" />

          {mode === ChooseOwnerMode.ADD && (
            <div className="mb-7 w-full">
              <Typography variant="h4" className="mt-6 inline-flex items-center gap-1 font-bold">
                Threshold
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <span className="flex text-[var(--color-border-main)]">
                        <InfoIcon className="size-4" />
                      </span>
                    }
                  />
                  <TooltipContent>{TOOLTIP_TITLES.THRESHOLD}</TooltipContent>
                </Tooltip>
              </Typography>

              <Typography variant="paragraph-small" className="mb-2 block">
                Any transaction requires the confirmation of:
              </Typography>

              <div className="flex flex-row items-center gap-4 pt-2">
                <div>
                  <Controller
                    control={control}
                    name="threshold"
                    rules={{ validate: (value) => validateThreshold(value, newNumberOfOwners) }}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger data-testid="owner-number-dropdown" aria-invalid={!!thresholdError}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {safe.owners.map((_, idx) => (
                            <SelectItem key={idx + 1} value={idx + 1}>
                              {idx + 1}
                            </SelectItem>
                          ))}
                          {!params.removedOwner && (
                            <SelectItem key={newNumberOfOwners} value={newNumberOfOwners}>
                              {newNumberOfOwners}
                            </SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
                <div>
                  <Typography>
                    out of {newNumberOfOwners} signer{maybePlural(newNumberOfOwners)}
                  </Typography>
                </div>
              </div>
            </div>
          )}

          {/* Outside the threshold block on purpose: Replace signer has no
              threshold selector, so the gate below must never be silent. */}
          {thresholdError && (
            <Typography color="destructive" className="mb-2">
              {thresholdError}
            </Typography>
          )}

          <Separator bleed="6" />

          <TxCardActions>
            <Button data-testid="add-owner-next-btn" type="submit" disabled={!isValid || resolving || !!thresholdError}>
              Next
            </Button>
          </TxCardActions>
        </form>
      </FormProvider>
    </TxCard>
  )
}
