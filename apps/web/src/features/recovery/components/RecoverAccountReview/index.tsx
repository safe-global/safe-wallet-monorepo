import { trackEvent } from '@/services/analytics'
import { RECOVERY_EVENTS } from '@/services/analytics/events/recovery'
import { Button } from '@safe-global/views/components/ui/button'
import { Typography } from '@safe-global/views/components/ui/typography'
import { Separator } from '@safe-global/views/components/ui/separator'
import { Spinner } from '@safe-global/views/components/ui/spinner'
import { useContext, useEffect, useState } from 'react'
import type { ReactElement } from 'react'

import useSafeInfo from '@/hooks/useSafeInfo'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { getRecoveryProposalTransactions } from '../../public/services/transaction'
import ErrorMessage from '@/components/tx/ErrorMessage'
import TxCheckError from '@/components/tx/TxCheckError'
import TxSubmitError from '@/components/tx/TxSubmitError'
import ConfirmationTitle, { ConfirmationTitleTypes } from '@safe-global/views/components/tx/shared/ConfirmationTitle'
import TxCard, { TxCardActions } from '@safe-global/views/components/tx-flow/common/TxCard'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import CheckWallet from '@/components/common/CheckWallet'
import { dispatchRecoveryProposal } from '../../public/services/recovery-sender'
import { createMultiSendCallOnlyTx, createTx } from '@/services/tx/tx-sender/create'
import { OwnerList } from '@/components/tx-flow/common/OwnerList'
import { selectDelayModifierByRecoverer } from '../../public/store/selectors'
import useWallet from '@/hooks/wallets/useWallet'
import useOnboard from '@/hooks/wallets/useOnboard'
import { TxModalContext } from '@/components/tx-flow'
import { asError } from '@safe-global/utils/services/exceptions/utils'
import { trackError, Errors } from '@/services/exceptions'
import { getDetailedPeriod } from '@safe-global/utils/utils/date'
import useRecovery from '../../public/hooks/useRecovery'
import { useIsValidRecoveryExecTransactionFromModule } from '../../hooks/useIsValidRecoveryExecution'
import { isWalletRejection } from '@/utils/wallets'
import WalletRejectionError from '@/components/tx/shared/errors/WalletRejectionError'

import { BalanceChanges } from '@/components/tx/security/BalanceChanges'
import NetworkWarning from '@/components/new-safe/create/NetworkWarning'
import useTxPreview from '@/components/tx/confirmation-views/useTxPreview'
import Summary from '@/components/transactions/TxDetails/Summary'
import useGasPrice from '@/hooks/useGasPrice'
import { useCurrentChain } from '@/hooks/useChains'
import { FEATURES, hasFeature } from '@safe-global/utils/utils/chains'
import type { AddressInfo } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'

type RecoverAccountReviewProps = {
  threshold: string
  owners: AddressInfo[]
}

function RecoverAccountReview({ threshold, owners }: RecoverAccountReviewProps): ReactElement | null {
  // Form state
  const [isSubmittable, setIsSubmittable] = useState<boolean>(true)
  const [submitError, setSubmitError] = useState<Error | undefined>()
  const [isRejectedByUser, setIsRejectedByUser] = useState<boolean>(false)

  // Hooks
  const { setTxFlow } = useContext(TxModalContext)
  const { safeTx, safeTxError, setSafeTx, setSafeTxError } = useContext(SafeTxContext)
  const { safe } = useSafeInfo()
  const safeSDK = useSafeSDK()
  const wallet = useWallet()
  const onboard = useOnboard()
  const [data] = useRecovery()
  const recovery = data && selectDelayModifierByRecoverer(data, wallet?.address ?? '')
  const [, executionValidationError] = useIsValidRecoveryExecTransactionFromModule(recovery?.address, safeTx)
  const [gasPrice, gasPriceError] = useGasPrice()
  const chain = useCurrentChain()

  const [txPreview] = useTxPreview(safeTx?.data)

  // Proposal
  const newThreshold = Number(threshold)
  const newOwners = owners

  useEffect(() => {
    if (!safeSDK) {
      return
    }

    const transactions = getRecoveryProposalTransactions({
      safe,
      newThreshold,
      newOwners,
    })

    const promise = transactions.length > 1 ? createMultiSendCallOnlyTx(transactions) : createTx(transactions[0])

    promise.then(setSafeTx).catch(setSafeTxError)
  }, [newThreshold, newOwners, safe, safeSDK, setSafeTx, setSafeTxError])

  const submitContext =
    recovery && onboard && wallet && safeTx && gasPrice ? { recovery, wallet, safeTx, gasPrice } : undefined

  // On modal submit
  const onSubmit = async () => {
    if (!submitContext) {
      return
    }
    const { recovery, wallet, safeTx, gasPrice } = submitContext

    setIsSubmittable(false)
    setSubmitError(undefined)
    setIsRejectedByUser(false)

    const isEIP1559 = chain && hasFeature(chain, FEATURES.EIP1559)
    const overrides = isEIP1559
      ? {
          maxFeePerGas: gasPrice.maxFeePerGas?.toString(),
          maxPriorityFeePerGas: gasPrice.maxPriorityFeePerGas?.toString(),
        }
      : { gasPrice: gasPrice.maxFeePerGas?.toString() }

    try {
      await dispatchRecoveryProposal({
        provider: wallet.provider,
        safe,
        safeTx,
        delayModifierAddress: recovery.address,
        signerAddress: wallet.address,
        overrides,
      })
      trackEvent({ ...RECOVERY_EVENTS.SUBMIT_RECOVERY_ATTEMPT })
    } catch (_err) {
      const err = asError(_err)
      if (isWalletRejection(err)) {
        setIsRejectedByUser(true)
      } else {
        trackError(Errors._804, err)
        setSubmitError(err)
      }
      setIsSubmittable(true)
      return
    }

    setTxFlow(undefined)
  }

  const submitDisabled = !submitContext || !isSubmittable

  return (
    <>
      <TxCard>
        <Typography className="mb-2">
          This transaction will reset the Account setup, changing the signers
          {newThreshold !== safe.threshold ? ' and threshold' : ''}.
        </Typography>

        <OwnerList owners={newOwners} />

        <Separator bleed="6" className="mt-4" />

        <div className="my-2">
          <Typography variant="paragraph-small" color="muted" className="block mb-2">
            After recovery, Safe account transactions will require:
          </Typography>
          <Typography>
            <b>{threshold}</b> out of <b>{owners.length} signers.</b>
          </Typography>
        </div>

        <Separator bleed="6" />

        {txPreview && <Summary safeTxData={safeTx?.data} {...txPreview} />}

        <BalanceChanges />

        <Separator className="mx-[calc(-1*var(--space-3))] mt-4" />

        <ConfirmationTitle variant={ConfirmationTitleTypes.execute} />

        {safeTxError && <TxCheckError error={safeTxError} />}

        {gasPriceError && <ErrorMessage error={gasPriceError}>Couldn&apos;t load the gas price</ErrorMessage>}

        {executionValidationError && <TxCheckError error={executionValidationError} />}

        {submitError && <TxSubmitError error={submitError} />}

        <NetworkWarning />

        {recovery?.delay !== undefined && (
          <ErrorMessage level="info">
            Recovery will be{' '}
            {recovery.delay === 0n
              ? 'immediately possible'
              : `possible in ${getDetailedPeriod(Number(recovery.delay))}`}{' '}
            after this transaction is executed.
          </ErrorMessage>
        )}

        {isRejectedByUser && <WalletRejectionError />}

        <Separator bleed="6" />

        <TxCardActions>
          <CheckWallet allowNonOwner checkNetwork>
            {(isOk) => (
              <Button data-testid="execute-btn" variant="default" disabled={!isOk || submitDisabled} onClick={onSubmit}>
                {!isSubmittable ? <Spinner className="size-5" /> : 'Execute'}
              </Button>
            )}
          </CheckWallet>
        </TxCardActions>
      </TxCard>
    </>
  )
}

export default RecoverAccountReview
