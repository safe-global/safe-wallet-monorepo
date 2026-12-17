import { useCallback, useContext, useState, type ReactElement } from 'react'
import { TxModalContext } from '@/components/tx-flow'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { parseSafeScopeKey } from '@safe-global/views/components/tx-flow/safe-scope/utils'
import { useSafeScopeControls } from '@safe-global/views/components/tx-flow/safe-scope/context'
import TxLayoutBase from '@/components/tx-flow/common/TxLayoutBase'
import ErrorMessage from '@/components/tx/ErrorMessage'
import { getProposerErrorText } from '@/features/proposers/public/utils/proposerErrors'
import { useParentSafeWalletNotice } from '../hooks/useParentSafeWalletNotice'
import { useEligibleSafeAccounts } from '../SafeAccountSelector/hooks/useEligibleSafeAccounts'
import { findSafeAccount } from '../SafeAccountSelector/utils'
import { formatContactLabel } from '@safe-global/views/features/spaces/components/Policies/utils/policyLabel'
import {
  CREATE_POLICY_TITLE,
  PARENT_SAFE_WALLET_COPY,
} from '@safe-global/views/features/spaces/components/Policies/ProposerRoleFlow/constants'
import { useGrantProposer } from './hooks/useGrantProposer'
import { useProposerValidation } from './hooks/useProposerValidation'
import ProposerRoleForm, { type ProposerRoleFormValues } from './ProposerRoleForm'
import ProposerRoleHeader from './ProposerRoleHeader'

const ProposerRoleFlowContent = (): ReactElement => {
  const [safeAccount, setSafeAccount] = useState<string>()
  const { setScope, clearScope } = useSafeScopeControls()
  const safeAccounts = useEligibleSafeAccounts({ signersOnly: true })
  const validateProposer = useProposerValidation()

  const { setTxFlow } = useContext(TxModalContext)
  const { grantProposerRole, isSubmitting, error, blockedReason, reset } = useGrantProposer()

  const account = findSafeAccount(safeAccounts.accounts, safeAccount)
  const parentSafeWallet = useParentSafeWalletNotice(account, PARENT_SAFE_WALLET_COPY)

  const onSafeAccountChange = useCallback(
    (value: string) => {
      reset()
      setSafeAccount(value)
      const target = parseSafeScopeKey(value)
      if (target) {
        setScope(target.chainId, target.safeAddress)
      } else {
        clearScope()
      }
    },
    [reset, setScope, clearScope],
  )

  const onSubmit = useCallback(
    async (values: ProposerRoleFormValues) => {
      const safeLabel = account && formatContactLabel(account.address, account.name)
      if (await grantProposerRole(values, safeLabel)) {
        setTxFlow(undefined)
      }
    },
    [grantProposerRole, setTxFlow, account],
  )

  const errorMessage = error ? (
    <ErrorMessage error={error}>{getProposerErrorText(error, 'Error adding proposer')}</ErrorMessage>
  ) : blockedReason ? (
    <ErrorMessage>{blockedReason}</ErrorMessage>
  ) : undefined

  return (
    <div className="min-[900px]:-mt-9">
      <TxLayoutBase
        title={<span className="block max-[899.95px]:px-4">{CREATE_POLICY_TITLE}</span>}
        subtitle={<ProposerRoleHeader />}
        step={0}
        stepCount={1}
        progress={100}
        hideStatusRail
        hideSafeShield
        hideProgress
        hideNonce
      >
        <ProposerRoleForm
          onSubmit={onSubmit}
          safeAccounts={safeAccounts}
          safeAccount={safeAccount}
          onSafeAccountChange={onSafeAccountChange}
          validateProposer={validateProposer}
          isSubmitting={isSubmitting}
          errorMessage={errorMessage}
          parentSafeWallet={parentSafeWallet}
        />
      </TxLayoutBase>
    </div>
  )
}

const ProposerRoleFlow = (): ReactElement => (
  <SafeScopeProvider>
    <ProposerRoleFlowContent />
  </SafeScopeProvider>
)

export default ProposerRoleFlow
