/**
 * TxFlowProvider - Central state management for transaction flows
 *
 * This provider manages:
 * - Flow navigation (step, progress, onPrev, onNext)
 * - Transaction state (isCreation, canExecute, willExecute, etc.)
 * - Form state (isSubmitLoading, submitError, isRejectedByUser)
 * - Role execution state (canExecuteThroughRole, willExecuteThroughRole)
 */
import type { TransactionDetails, Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { ReactNode, ReactElement, SetStateAction, Dispatch, ComponentType } from 'react'
import useIsSafeOwner from '@/hooks/useIsSafeOwner'
import { useIsWalletProposer } from '@/hooks/useProposers'
import { useAlreadySigned, useImmediatelyExecutable, useValidateNonce } from '@/components/tx/shared/hooks'
import { useAppSelector } from '@/store'
import { selectSettings } from '@/store/settingsSlice'
import {
  findAllowingRole,
  findMostLikelyRole,
  type Role,
  useRoles,
} from '@/components/tx-flow/actions/ExecuteThroughRole/ExecuteThroughRoleForm/hooks'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useLazyTransactionsGetTransactionByIdV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { getGasPaymentSource, trackTxEvents } from '@/components/tx/shared/tracking'
import { useSigner } from '@/hooks/wallets/useWallet'
import useChainId from '@/hooks/useChainId'
import useIsCounterfactualSafe from '@/features/counterfactual/public/hooks/useIsCounterfactualSafe'
import useTxDetails from '@/hooks/useTxDetails'
import { buildDeclared, type DeclaredAttribution } from '@safe-global/utils/utils/declaredAttribution'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useSafeShield } from '@/features/safe-shield/public/hooks/useSafeShield'
import { useIsPayFromSafeEnabled } from '@/features/fee-payment/public/hooks/useIsPayFromSafeEnabled'
import { useIsWorkspacePro } from '@/features/tx-notes/public/hooks/useIsWorkspacePro'
import { isPaidFromSafe } from '@safe-global/utils/utils/isPaidFromSafe'
import { isMultisigDetailedExecutionInfo, isOneSignatureShort } from '@/utils/transaction-guards'
import type { GasPayer } from '@/utils/gasPayment'
import type { RenderFinish } from '@/components/tx-flow/flows/SuccessScreen'
import { isSafeSigner, isSmartContractWallet } from '@/utils/wallets'
import useAsync from '@safe-global/utils/hooks/useAsync'

export type TxFlowContextType<T extends unknown = any> = {
  step: number
  progress: number
  data?: T
  onPrev: () => void
  onNext: (data?: T) => void

  txLayoutProps: {
    title?: ReactNode
    subtitle?: ReactNode
    icon?: ComponentType
    txSummary?: Transaction
    hideNonce?: boolean
    fixedNonce?: boolean
    hideProgress?: boolean
    hideBack?: boolean
    isReplacement?: boolean
    isMessage?: boolean
  }
  updateTxLayoutProps: (props: TxFlowContextType['txLayoutProps']) => void
  trackTxEvent: (txId: string, isExecuted?: boolean, isRoleExecution?: boolean, isProposerCreation?: boolean) => void

  txId?: string
  txNonce?: number
  /** Holds the success screen's "Finish" after an execution, until what the flow changed is served. */
  renderFinish?: RenderFinish
  isCreation: boolean
  isRejection: boolean
  onlyExecute: boolean
  isProposing: boolean
  willExecute: boolean
  isExecutable: boolean
  canExecute: boolean
  shouldExecute: boolean
  setShouldExecute: Dispatch<SetStateAction<boolean>>
  isLastSignature: boolean
  willSignBeforeExecute: boolean
  continueToExecute: (txId: string) => void

  isSubmitLoading: boolean
  setIsSubmitLoading: Dispatch<SetStateAction<boolean>>

  isSubmitDisabled: boolean
  setIsSubmitDisabled: Dispatch<SetStateAction<boolean>>

  submitError?: Error
  setSubmitError: Dispatch<SetStateAction<Error | undefined>>
  isRejectedByUser: boolean
  setIsRejectedByUser: Dispatch<SetStateAction<boolean>>

  gasPaymentOption?: GasPayer
  setGasPaymentOption: Dispatch<SetStateAction<GasPayer | undefined>>

  willExecuteThroughRole: boolean
  canExecuteThroughRole: boolean
  txDetails?: TransactionDetails
  txDetailsLoading?: boolean
  isBatch: boolean
  isBatchable: boolean
  role?: Role
  declared?: DeclaredAttribution
}

export const initialContext: TxFlowContextType = {
  step: 0,
  progress: 0,
  data: undefined,
  onPrev: () => {},
  onNext: () => {},

  txLayoutProps: {},
  updateTxLayoutProps: () => {},
  trackTxEvent: () => {},

  isCreation: false,
  isRejection: false,
  onlyExecute: false,
  isProposing: false,
  willExecute: false,
  isExecutable: false,
  canExecute: false,
  shouldExecute: false,
  setShouldExecute: () => {},
  isLastSignature: false,
  willSignBeforeExecute: false,
  continueToExecute: () => {},

  isSubmitLoading: false,
  setIsSubmitLoading: () => {},

  isSubmitDisabled: false,
  setIsSubmitDisabled: () => {},

  submitError: undefined,
  setSubmitError: () => {},
  isRejectedByUser: false,
  setIsRejectedByUser: () => {},

  gasPaymentOption: undefined,
  setGasPaymentOption: () => {},

  willExecuteThroughRole: false,
  canExecuteThroughRole: false,
  isBatch: false,
  isBatchable: true,
}

export const TxFlowContext = createContext<TxFlowContextType>(initialContext)

export type TxFlowProviderProps<T extends unknown> = {
  children: ReactNode
  step: number
  data: T
  prevStep: () => void
  nextStep: (data: T) => void
  progress?: number
  txId?: string
  txNonce?: TxFlowContextType['txNonce']
  isExecutable?: boolean
  onlyExecute?: TxFlowContextType['onlyExecute']
  isRejection?: TxFlowContextType['isRejection']
  txLayoutProps?: TxFlowContextType['txLayoutProps']
  isBatch?: TxFlowContextType['isBatch']
  isBatchable?: TxFlowContextType['isBatchable']
  declared?: DeclaredAttribution
  onContinueToExecute?: (txId: string) => void
  renderFinish?: TxFlowContextType['renderFinish']
}

const TxFlowProvider = <T extends unknown>({
  children,
  step,
  data,
  nextStep,
  prevStep,
  progress = 0,
  txId: initialTxId,
  txNonce,
  isExecutable = false,
  onlyExecute = initialContext.onlyExecute,
  txLayoutProps: defaultTxLayoutProps = initialContext.txLayoutProps,
  isRejection = initialContext.isRejection,
  isBatch = initialContext.isBatch,
  isBatchable = initialContext.isBatchable,
  declared,
  onContinueToExecute,
  renderFinish,
}: TxFlowProviderProps<T>): ReactElement => {
  const signer = useSigner()
  const isSafeOwner = useIsSafeOwner()
  const { safe } = useSafeInfo()
  const isProposer = useIsWalletProposer()
  const chainId = useChainId()
  const { safeTx, txOrigin } = useContext(SafeTxContext)
  const isCorrectNonce = useValidateNonce(safeTx)
  const { transactionExecution } = useAppSelector(selectSettings)
  const [shouldExecute, setShouldExecute] = useState<boolean>(transactionExecution)
  const [isSubmitLoading, setIsSubmitLoading] = useState<boolean>(initialContext.isSubmitLoading)
  const [isSubmitDisabled, setIsSubmitDisabled] = useState<boolean>(initialContext.isSubmitDisabled)
  const [submitError, setSubmitError] = useState<Error | undefined>(initialContext.submitError)
  const [isRejectedByUser, setIsRejectedByUser] = useState<boolean>(initialContext.isRejectedByUser)
  const [gasPaymentOption, setGasPaymentOption] = useState<GasPayer | undefined>(initialContext.gasPaymentOption)
  const [txLayoutProps, setTxLayoutProps] = useState<TxFlowContextType['txLayoutProps']>(defaultTxLayoutProps)
  const [trigger] = useLazyTransactionsGetTransactionByIdV1Query()
  const isCounterfactualSafe = useIsCounterfactualSafe()
  const [signedTxId, setSignedTxId] = useState<string>()
  // Signing a proposal with the Safe paying proposes a new tx, so the signed id wins over the one the flow opened.
  const txId = signedTxId ?? initialTxId
  const [txDetails, , txDetailsLoading] = useTxDetails(txId)
  const { needsRiskConfirmation, isRiskConfirmed } = useSafeShield()
  const isUntrustedSafeBlocked = needsRiskConfirmation && !isRiskConfirmed

  const isCreation = !initialTxId
  const isNewExecutableTx = useImmediatelyExecutable() && isCreation

  const isProposing = !!isProposer && !isSafeOwner && isCreation

  // Check if a Zodiac Roles mod is enabled and if the user is a member of any role that allows the transaction
  const roles = useRoles(
    !isCounterfactualSafe && isCreation && !(isNewExecutableTx && isSafeOwner) ? safeTx : undefined,
  )
  const allowingRole = findAllowingRole(roles)
  const mostLikelyRole = findMostLikelyRole(roles)
  const canExecuteThroughRole = !!allowingRole || (!!mostLikelyRole && !isSafeOwner)
  const preferThroughRole = canExecuteThroughRole && !isSafeOwner // execute through role if a non-owner role member wallet is connected

  const signerChainId = signer?.chainId
  const signerAddress = signer?.address
  const viaSafe = !!signer && isSafeSigner(signer)
  const [isSmartContractSigner = false] = useAsync(
    () =>
      signerChainId && signerAddress && !viaSafe ? isSmartContractWallet(signerChainId, signerAddress) : undefined,
    [signerChainId, signerAddress, viaSafe],
  )
  const signatureCount = safeTx?.signatures.size ?? 0

  // The last signer of an m/n Safe executes directly, with the implicit executor approval
  const canApproveByExecuting = safe.threshold > 1 && !viaSafe

  // On-chain signatures only count once indexed, so these signers can only execute fully signed txs
  const isAwaitingOnChainSignatures =
    (viaSafe || isSmartContractSigner) && !canApproveByExecuting && signatureCount < safe.threshold

  // If checkbox is checked and the transaction is executable, execute it, otherwise sign it
  const canExecute = isCorrectNonce && (isExecutable || isNewExecutableTx) && !isAwaitingOnChainSignatures
  const willExecute = (onlyExecute || shouldExecute) && canExecute && !preferThroughRole
  const willExecuteThroughRole =
    (onlyExecute || shouldExecute) && canExecuteThroughRole && (!canExecute || preferThroughRole)

  const hasSigned = useAlreadySigned(safeTx)
  const isLastSignature =
    canExecute && !isProposing && !hasSigned && isOneSignatureShort(signatureCount, safe.threshold)
  const willSignBeforeExecute = isLastSignature && !canApproveByExecuting

  const continueToExecute = useCallback(
    (txId: string) => {
      setSignedTxId(txId)
      onContinueToExecute?.(txId)
    },
    [onContinueToExecute],
  )

  const updateTxLayoutProps = useCallback((props: TxFlowContextType['txLayoutProps']) => {
    setTxLayoutProps({ ...defaultTxLayoutProps, ...props })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const isPayFromSafeChain = useIsPayFromSafeEnabled() ?? false
  const isWorkspacePro = useIsWorkspacePro()

  const trackTxEvent = useCallback(
    async (txId: string, isExecuted = false, isRoleExecution = false, isProposerCreation = false) => {
      const { data: details } = await trigger({ chainId, id: txId })

      const exec =
        details && isMultisigDetailedExecutionInfo(details.detailedExecutionInfo)
          ? details.detailedExecutionInfo
          : undefined
      const gasPaymentSource = getGasPaymentSource({
        isSafePaid:
          !!exec &&
          isPaidFromSafe({
            gasPrice: exec.gasPrice,
            baseGas: exec.baseGas,
            refundReceiver: exec.refundReceiver?.value,
          }),
        isExecuted,
        gasPaymentOption,
        isPayFromSafeChain,
      })
      // Compute isMassPayout from data (recipients.length > 1)
      const recipients = (data as { recipients?: unknown[] } | undefined)?.recipients
      const isMassPayout = Array.isArray(recipients) && recipients.length > 1
      // Track tx event
      trackTxEvents(
        details,
        isCreation && !signedTxId,
        isExecuted,
        isRoleExecution,
        isProposerCreation,
        !!signer?.isSafe,
        txOrigin,
        isMassPayout,
        safe.threshold,
        gasPaymentSource,
        isExecuted ? gasPaymentOption : undefined,
        isWorkspacePro,
      )
    },
    [
      chainId,
      isCreation,
      signedTxId,
      trigger,
      signer?.isSafe,
      txOrigin,
      data,
      safe.threshold,
      isPayFromSafeChain,
      gasPaymentOption,
      isWorkspacePro,
    ],
  )

  const resolvedDeclared = useMemo(
    () => declared ?? buildDeclared(isBatch ? 'NATIVE_BATCH' : 'NATIVE_TRANSFER'),
    [declared, isBatch],
  )

  const value = {
    step,
    progress,
    data,
    onPrev: prevStep,
    onNext: nextStep,

    txLayoutProps,
    updateTxLayoutProps,
    trackTxEvent,

    txId,
    txNonce,
    renderFinish,
    isCreation,
    isRejection,
    onlyExecute,
    isProposing,
    isExecutable,
    canExecute,
    willExecute,
    shouldExecute,
    setShouldExecute,
    isLastSignature,
    willSignBeforeExecute,
    continueToExecute,

    isSubmitLoading,
    setIsSubmitLoading,

    isSubmitDisabled: isSubmitDisabled || isSubmitLoading || isUntrustedSafeBlocked,
    setIsSubmitDisabled,

    submitError,
    setSubmitError,
    isRejectedByUser,
    setIsRejectedByUser,

    gasPaymentOption,
    setGasPaymentOption,

    willExecuteThroughRole,
    canExecuteThroughRole,
    role: allowingRole || mostLikelyRole,
    txDetails,
    txDetailsLoading,
    isBatch,
    isBatchable,
    declared: resolvedDeclared,
  }

  return <TxFlowContext.Provider value={value}>{children}</TxFlowContext.Provider>
}

export default TxFlowProvider
