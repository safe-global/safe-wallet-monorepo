import useWalletCanPay from '@/hooks/useWalletCanPay'
import madProps from '@/utils/mad-props'
import { type ReactElement, type SyntheticEvent, useContext } from 'react'
import { Typography } from '@safe-global/views/components/ui/typography'
import { Separator } from '@safe-global/views/components/ui/separator'

import ErrorMessage from '@/components/tx/ErrorMessage'
import TxCheckError from '@/components/tx/TxCheckError'
import { trackError, Errors } from '@/services/exceptions'
import { useCurrentChain } from '@/hooks/useChains'
import { getTxOptions } from '@/utils/transactions'
import CheckWallet from '@/components/common/CheckWallet'

import type { SafeTransaction } from '@safe-global/types-kit'
import { TxModalContext } from '@/components/tx-flow'
import { SuccessScreenFlow } from '@/components/tx-flow/flows/SuccessScreenFlow'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import AdvancedParams from '../../../../tx/AdvancedParams'
import { useAdvancedParams } from '@/components/tx/AdvancedParams/useAdvancedParams'
import { asError } from '@safe-global/utils/services/exceptions/utils'
import { isWalletRejection } from '@/utils/wallets'

import css from './styles.module.css'
import commonCss from '@safe-global/views/components/tx-flow/common/styles.module.css'

import { pollModuleTransactionId, useExecuteThroughRole, useGasLimit, useMetaTransactions, type Role } from './hooks'
import { decodeBytes32String } from 'ethers'
import useOnboard from '@/hooks/wallets/useOnboard'
import useWallet from '@/hooks/wallets/useWallet'
import useSafeInfo from '@/hooks/useSafeInfo'
import { assertOnboard, assertWallet } from '@/utils/helpers'
import { dispatchModuleTxExecution } from '@/services/tx/tx-sender/dispatch'
import { Status } from 'zodiac-roles-deployments'
import { useSafeShield } from '@/features/safe-shield/public/hooks/useSafeShield'
import SplitMenuButton from '@safe-global/views/components/common/SplitMenuButton'
import { TxCardActions } from '@safe-global/views/components/tx-flow/common/TxCard'
import type { SlotComponentProps, SlotName } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import { useAppDispatch } from '@/store'
import { showNotification } from '@/store/notificationsSlice'
import { useGetWorkspaceNoteProposal } from '@/features/tx-notes/public/hooks/useWorkspaceNoteDraft'
import { TxFlowContext } from '../../../TxFlowProvider'
import type { SubmitCallback } from '../../../TxFlow'

const RoleChip = ({ children }: { children: string }) => {
  let humanReadableRoleKey = children
  try {
    humanReadableRoleKey = decodeBytes32String(children)
  } catch (e) {}

  return <span className={css.roleChip}>{humanReadableRoleKey}</span>
}

export const ExecuteThroughRoleForm = ({
  safeTx,
  role,
  onSubmit,
  onSubmitSuccess,
  disableSubmit = false,
  options = [],
  onChange,
  slotId,
  txSecurity,
}: SlotComponentProps<SlotName.ComboSubmit> & {
  safeTx?: SafeTransaction
  role: Role
  disableSubmit?: boolean
  onSubmitSuccess?: SubmitCallback
  txSecurity: ReturnType<typeof useSafeShield>
}): ReactElement => {
  const currentChain = useCurrentChain()
  const onboard = useOnboard()
  const wallet = useWallet()
  const { safe } = useSafeInfo()
  const dispatch = useAppDispatch()
  const getWorkspaceNote = useGetWorkspaceNoteProposal()

  const chainId = currentChain?.chainId || '1'

  const { setTxFlow } = useContext(TxModalContext)
  const scope = useSafeScope()
  const { needsRiskConfirmation, isRiskConfirmed } = txSecurity
  const { isSubmitLoading, setIsSubmitLoading, setSubmitError, setIsRejectedByUser } = useContext(TxFlowContext)

  const permissionsError = role.status !== null ? PermissionsErrorMessage[role.status] : null
  const metaTransactions = useMetaTransactions(safeTx)
  const multiSendImpossible = metaTransactions.length > 1 && !role.multiSend

  // Wrap call, routing it through the Roles mod with the allowing role
  const txThroughRole = useExecuteThroughRole({
    role: role.status === Status.Ok && !multiSendImpossible ? role : undefined,
    metaTransactions,
  })

  // Estimate gas limit
  const { gasLimit, gasLimitError } = useGasLimit(txThroughRole)
  const [advancedParams, setAdvancedParams] = useAdvancedParams(gasLimit)

  // On form submit
  const handleSubmit = async (e: SyntheticEvent) => {
    e.preventDefault()

    assertWallet(wallet)
    assertOnboard(onboard)

    setIsSubmitLoading(true)
    setSubmitError(undefined)
    setIsRejectedByUser(false)

    if (!txThroughRole) {
      throw new Error('Execution through role is not possible')
    }

    const txOptions = getTxOptions(advancedParams, currentChain)

    onSubmit?.()

    let txHash: string
    try {
      txHash = await dispatchModuleTxExecution(
        { ...txThroughRole, ...txOptions },
        wallet.provider,
        safe.chainId,
        safe.address.value,
      )
    } catch (_err) {
      const err = asError(_err)
      if (isWalletRejection(err)) {
        setIsRejectedByUser(true)
      } else {
        trackError(Errors._815, err)
        setSubmitError(err)
      }
      setIsSubmitLoading(false)
      return
    }

    // A module transaction is never proposed to CGW, so there is nothing to attach the note to
    if (getWorkspaceNote()) {
      dispatch(
        showNotification({
          message: 'The transaction note was not saved: a transaction executed through a role is not proposed.',
          variant: 'warning',
          groupKey: 'workspace-note-not-saved-role',
        }),
      )
    }

    const successScope = scope ? { chainId: scope.chainId, safeAddress: scope.safeAddress } : undefined

    // On success, forward to the success screen, initially without a txId
    setTxFlow(<SuccessScreenFlow txHash={txHash} scope={successScope} />, undefined, false)

    // Wait for module tx to be indexed
    const transactionService = currentChain?.transactionService
    if (!transactionService) {
      throw new Error('Transaction service not found')
    }
    const txId = await pollModuleTransactionId(chainId, safe.address.value, txHash)
    onSubmitSuccess?.({ txId, isExecuted: true })

    // Update the success screen so it shows a link to the transaction
    setTxFlow(<SuccessScreenFlow txId={txId} scope={successScope} />, undefined, false)
  }

  const walletCanPay = useWalletCanPay({
    gasLimit,
    maxFeePerGas: advancedParams.maxFeePerGas,
  })

  const submitDisabled =
    !txThroughRole || isSubmitLoading || disableSubmit || (needsRiskConfirmation && !isRiskConfirmed)

  return (
    <>
      <form onSubmit={handleSubmit}>
        {!permissionsError && (
          <>
            <Typography className="mb-4">
              Your <RoleChip>{role.roleKey}</RoleChip> role allows you to execute this transaction without the
              confirmations of other owners.
            </Typography>

            <div className={commonCss.params}>
              <AdvancedParams
                willExecute
                params={advancedParams}
                recommendedGasLimit={gasLimit}
                onFormSubmit={setAdvancedParams}
                gasLimitError={gasLimitError}
              />
            </div>
          </>
        )}

        {permissionsError && (
          <div className="mb-4">
            <Typography className="mb-4">
              You are a member of the <RoleChip>{role.roleKey}</RoleChip> role but it does not allow this transaction.
            </Typography>

            <ErrorMessage>{permissionsError}</ErrorMessage>
          </div>
        )}

        <Typography variant="paragraph-mini" className="mb-4 flex gap-[2px] text-muted-foreground">
          Powered by
          <img src="/images/transactions/zodiac-roles.svg" width={16} height={16} alt="Zodiac Roles" />
          <span className={css.zodiac}>Zodiac</span>
        </Typography>

        {multiSendImpossible && (
          <div className="mt-2">
            <ErrorMessage>
              The current configuration of the Zodiac Roles module does not allow executing multiple transactions in
              batch.
            </ErrorMessage>
          </div>
        )}

        {!walletCanPay ? (
          <div className="mt-2">
            <ErrorMessage level="info">
              Your connected wallet doesn&apos;t have enough funds to execute this transaction.
            </ErrorMessage>
          </div>
        ) : (
          gasLimitError && (
            <div className="mt-2">
              <TxCheckError error={gasLimitError} />
            </div>
          )
        )}

        <div className="pt-6">
          <Separator bleed="6" />
        </div>

        <TxCardActions>
          {/* Submit button, also available to non-owner role members */}
          <CheckWallet allowNonOwner checkNetwork={!submitDisabled}>
            {(isOk) => (
              <SplitMenuButton
                selected={slotId}
                onChange={({ id }) => onChange?.(id)}
                options={options}
                disabled={!isOk || submitDisabled}
                loading={isSubmitLoading}
              />
            )}
          </CheckWallet>
        </TxCardActions>
      </form>
    </>
  )
}

export default madProps(ExecuteThroughRoleForm, {
  txSecurity: useSafeShield,
})

const PermissionsErrorMessage: Record<Status, string | null> = {
  [Status.Ok]: null,

  [Status.DelegateCallNotAllowed]: 'Role is not allowed to delegate call to target address',
  [Status.TargetAddressNotAllowed]: 'Role is not allowed to call target address',
  [Status.FunctionNotAllowed]: 'Role is not allowed to call this function on the target address',
  [Status.SendNotAllowed]: 'Role is not allowed to send to target address',
  [Status.OrViolation]: 'Condition violation: None of the Or branch conditions are met',
  [Status.NorViolation]: 'Condition violation: At least one Nor branch condition is met',
  [Status.ParameterNotAllowed]: 'Condition violation: Parameter value is not allowed',
  [Status.ParameterLessThanAllowed]: 'Condition violation: Parameter value is less than allowed',
  [Status.ParameterGreaterThanAllowed]: 'Condition violation: Parameter value is greater than allowed',
  [Status.ParameterNotAMatch]: 'Condition violation: Parameter value does not match',
  [Status.NotEveryArrayElementPasses]: 'Condition violation: Not every array element meets the criteria',
  [Status.NoArrayElementPasses]: 'Condition violation: None of the array elements meet the criteria',
  [Status.ParameterNotSubsetOfAllowed]: 'Condition violation: Parameter value is not a subset of allowed values',
  [Status.BitmaskOverflow]: 'Condition violation: Bitmask exceeded value length',
  [Status.BitmaskNotAllowed]: 'Condition violation: Bitmask does not allow the value',
  [Status.CustomConditionViolation]: 'Condition violation: Custom condition is not met',
  [Status.AllowanceExceeded]: 'Condition violation: Allowance is exceeded',
  [Status.CallAllowanceExceeded]: 'Condition violation: Call allowance is exceeded',
  [Status.EtherAllowanceExceeded]: 'Condition violation: Ether allowance is exceeded',
}
