import { useEffect, useRef, type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import { FormProvider, useFieldArray, useForm } from 'react-hook-form'
import TxCard, { TxCardActions } from '@safe-global/views/components/tx-flow/common/TxCard'
import { Button } from '@safe-global/views/components/ui/button'
import type { SafeAccountEntry } from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/types'
import { findSafeAccount } from '../../SafeAccountSelector/utils'
import { useIsEditMode } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/EditFlow/EditModeContext'
import PendingRemovalsCard from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/EditFlow/PendingRemovalsCard'
import { useEditState } from '../EditFlow/useEditState'
import SafeAccountField from './SafeAccountField'
import SpenderCallout from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/CreateStep/SpenderCallout'
import AllowlistNotice from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/CreateStep/AllowlistNotice'
import SpenderCard from './SpenderCard'
import {
  createDefaultFormValues,
  createEmptySpender,
  type SpendingLimitPolicyFormValues,
} from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/types'
import {
  ADD_SPENDER_LABEL,
  NEXT_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/constants'

export type SpendingLimitPolicyFormProps = {
  defaultValues: SpendingLimitPolicyFormValues
  onSubmit: (values: SpendingLimitPolicyFormValues) => void
  accounts: SafeAccountEntry[]
  isAccountsLoading: boolean
  isAccountsError: boolean
  onRetryAccounts: () => void
  hasWallet: boolean
  onSafeChange: (chainId: string, address: string) => void
  /** `${chainId}:${address}` of the scoped Safe; a change after mount clears every token selection. */
  scopeKey?: string
  /** Every spender address currently typed, for the poisoning check the connected step runs. */
  onSpendersChange?: (addresses: string[]) => void
  isCalloutDismissed: boolean
  onDismissCallout: () => void
}

/**
 * Safe → spender cards → limit rows. It takes accounts and the scope key as props and hands values back
 * through callbacks, so it renders in Storybook and tests without `TxFlow`.
 */
const SpendingLimitPolicyForm = ({
  defaultValues,
  onSubmit,
  accounts,
  isAccountsLoading,
  isAccountsError,
  onRetryAccounts,
  hasWallet,
  onSafeChange,
  scopeKey,
  onSpendersChange,
  isCalloutDismissed,
  onDismissCallout,
}: SpendingLimitPolicyFormProps): ReactElement => {
  const formMethods = useForm<SpendingLimitPolicyFormValues>({ defaultValues, mode: 'onChange' })
  const { control, handleSubmit, formState, watch, getValues, reset } = formMethods
  const { fields, append, remove } = useFieldArray({ control, name: 'spenders' })
  const isEditMode = useIsEditMode()
  const { removalCopy, discardChanges, isUnchangedEdit } = useEditState(formMethods)

  // A limit is entered for one Safe: its token exists on that Safe's chain, and only a test chain offers the short
  // reset periods. Switching Safe therefore starts the policy over rather than leaving fields that describe the
  // previous one. The first selection is not a switch, and an edit cannot switch Safe at all.
  const previousScopeKey = useRef(scopeKey)
  useEffect(() => {
    const previous = previousScopeKey.current
    previousScopeKey.current = scopeKey
    if (isEditMode || previous === undefined || previous === scopeKey) {
      return
    }

    reset({ ...createDefaultFormValues(), safe: getValues('safe') })
  }, [isEditMode, scopeKey, getValues, reset])

  // RHF hands back the same mutated array every render, so key on the joined values, not the reference.
  const spenders = watch('spenders') ?? []
  const spenderAddressesKey = spenders.map((spender) => spender?.address ?? '').join(',')
  useEffect(() => {
    onSpendersChange?.(spenderAddressesKey.split(',').filter(Boolean))
  }, [spenderAddressesKey, onSpendersChange])

  // The selector shows a placeholder for a Safe the resolved list lacks (prefilled, or a wallet switch after picking).
  const selectedSafe = findSafeAccount(accounts, watch('safe'))
  const isSafeBlocked = !isEditMode && (!selectedSafe || Boolean(selectedSafe.ineligibleReason))
  // The selector hides the reason of the Safe an edit is locked to, so the notice says it there too.
  const hasActiveAllowlist = selectedSafe?.ineligibleReason === 'allowlist-active'

  return (
    <TxCard>
      <FormProvider {...formMethods}>
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-col gap-5"
          data-testid="spending-limit-policy-form"
        >
          {!isEditMode && <SpenderCallout dismissed={isCalloutDismissed} onDismiss={onDismissCallout} />}

          <SafeAccountField
            accounts={accounts}
            isLoading={isAccountsLoading}
            isError={isAccountsError}
            onRetry={onRetryAccounts}
            hasWallet={hasWallet}
            onSafeChange={onSafeChange}
            readOnly={isEditMode}
          />

          {hasActiveAllowlist && <AllowlistNotice />}

          {removalCopy && <PendingRemovalsCard copy={removalCopy} onDiscard={discardChanges} />}

          {fields.map((field, index) => (
            <SpenderCard
              key={field.id}
              spenderIndex={index}
              spenderCount={fields.length}
              removable={isEditMode || fields.length > 1}
              onRemove={() => remove(index)}
            />
          ))}

          <div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => append(createEmptySpender())}
              data-testid="add-spender-btn"
            >
              <Plus />
              {ADD_SPENDER_LABEL}
            </Button>
          </div>

          <TxCardActions>
            <Button
              type="submit"
              size="submit"
              disabled={!formState.isValid || isSafeBlocked || isUnchangedEdit}
              data-testid="next-btn"
            >
              {NEXT_LABEL}
            </Button>
          </TxCardActions>
        </form>
      </FormProvider>
    </TxCard>
  )
}

export default SpendingLimitPolicyForm
