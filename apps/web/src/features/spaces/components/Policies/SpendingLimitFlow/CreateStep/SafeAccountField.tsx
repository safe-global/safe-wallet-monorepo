import type { ReactElement } from 'react'
import { Controller, useFormContext } from 'react-hook-form'
import { parseSafeScopeKey } from '@safe-global/views/components/tx-flow/safe-scope/utils'
import SafeAccountSelector from '../../SafeAccountSelector'
import {
  getNestedSafesNoticeText,
  NESTED_SAFES_NOTICE_TITLE,
} from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/constants'
import type { SafeAccountEntry } from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/types'
import type { SpendingLimitPolicyFormValues } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/types'

export type SafeAccountFieldProps = {
  accounts: SafeAccountEntry[]
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  hasWallet: boolean
  /** The picked `${chainId}:${address}`, already split. */
  onSafeChange: (chainId: string, address: string) => void
  readOnly?: boolean
}

const SafeAccountField = ({
  accounts,
  isLoading,
  isError,
  onRetry,
  hasWallet,
  onSafeChange,
  readOnly = false,
}: SafeAccountFieldProps): ReactElement => {
  const { control } = useFormContext<SpendingLimitPolicyFormValues>()

  return (
    <Controller
      control={control}
      name="safe"
      rules={{ required: true }}
      render={({ field }) => (
        <SafeAccountSelector
          accounts={accounts}
          value={field.value || undefined}
          onChange={(id) => {
            field.onChange(id)
            const target = parseSafeScopeKey(id)
            if (target) {
              onSafeChange(target.chainId, target.safeAddress)
            }
          }}
          isLoading={isLoading}
          isError={isError}
          onRetry={onRetry}
          hasWallet={hasWallet}
          readOnly={readOnly}
          notice={{ title: NESTED_SAFES_NOTICE_TITLE, description: getNestedSafesNoticeText('spending limits') }}
          name={field.name}
          id="spending-limit-safe-account"
        />
      )}
    />
  )
}

export default SafeAccountField
