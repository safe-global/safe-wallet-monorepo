import type { TransactionDetails, TransactionPreview } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { PropsWithChildren, ReactElement } from 'react'
import { useCallback, useContext } from 'react'
import madProps from '@/utils/mad-props'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import TxCheckError from '../TxCheckError'
import TxCard, { TxCardActions } from '@safe-global/views/components/tx-flow/common/TxCard'
import ParsingErrorBoundary from '@/components/common/ObservabilityErrorBoundary/ParsingErrorBoundary'
import ApprovalEditor from '../ApprovalEditor'
import { useApprovalInfos } from '../ApprovalEditor/hooks/useApprovalInfos'
import NetworkWarning from '@/components/new-safe/create/NetworkWarning'
import ConfirmationView from '../confirmation-views'
import UnknownContractError from '@/components/tx/shared/errors/UnknownContractError'
import { TxFlowContext } from '@/components/tx-flow/TxFlowProvider'
import { FeePayerContext } from '@/components/tx-flow/FeePayerContext'
import { Slot } from '@/components/tx-flow/slots/Slot'
import { SlotName } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import type { SubmitCallback } from '@/components/tx-flow/TxFlow'
import { Button } from '@safe-global/views/components/ui/button'
import { Spinner } from '@safe-global/views/components/ui/spinner'
import { Separator } from '@safe-global/views/components/ui/separator'
import CheckWallet from '@/components/common/CheckWallet'
import { MODALS_EVENTS } from '@/services/analytics/events/modals'
import { trackEvent } from '@/services/analytics'
import { useSafeShield } from '@/features/safe-shield/public/hooks/useSafeShield'

export type ReviewTransactionContentProps = PropsWithChildren<{
  onSubmit: SubmitCallback
  withDecodedData?: boolean
  withMultisend?: boolean
}>

export const ReviewTransactionContent = ({
  safeTx,
  safeTxError,
  safeShield,
  onSubmit,
  children,
  txDetails,
  txPreview,
  withDecodedData = true,
  withMultisend = true,
}: ReviewTransactionContentProps & {
  safeTx: ReturnType<typeof useSafeTx>
  safeTxError: ReturnType<typeof useSafeTxError>
  safeShield: ReturnType<typeof useSafeShield>
  isCreation?: boolean
  txDetails?: TransactionDetails
  txPreview?: TransactionPreview
}): ReactElement => {
  const { isBatch, isCreation, isRejection, isSubmitLoading, isSubmitDisabled, onlyExecute } = useContext(TxFlowContext)
  const feePayer = useContext(FeePayerContext)
  const isFeeQuoteMissing = !!feePayer && (feePayer.isQuoteLoading || feePayer.hasQuoteError)
  const { needsRiskConfirmation, isRiskConfirmed } = safeShield
  const [readableApprovals] = useApprovalInfos({ safeTransaction: safeTx })
  const isApproval = readableApprovals && readableApprovals.length > 0

  const onContinueClick = useCallback(() => {
    trackEvent(MODALS_EVENTS.CONTINUE_CLICKED)
    onSubmit()
  }, [onSubmit])

  return (
    <>
      <TxCard>
        {children}

        <ConfirmationView
          isCreation={isCreation}
          txDetails={txDetails}
          txPreview={txPreview}
          safeTx={safeTx}
          isBatch={isBatch}
          isApproval={isApproval}
          withDecodedData={withDecodedData}
          withMultisend={withMultisend}
        >
          {!isRejection && isApproval && (
            <ParsingErrorBoundary>
              <ApprovalEditor safeTransaction={safeTx} />
            </ParsingErrorBoundary>
          )}
        </ConfirmationView>

        <Slot name={SlotName.Main} />

        <Separator bleed="6" className="mt-4" />

        {safeTxError && <TxCheckError error={safeTxError} />}

        <Slot name={SlotName.Footer} />
        <NetworkWarning />
        <UnknownContractError txData={txDetails?.txData ?? txPreview?.txData} />

        <TxCardActions className="!mt-0">
          {/* Continue button */}
          <CheckWallet allowNonOwner={onlyExecute} allowGnosisPaySafe checkNetwork={!isSubmitDisabled}>
            {(isOk) => {
              return (
                <Button
                  data-testid="continue-sign-btn"
                  type="submit"
                  size="submit"
                  onClick={onContinueClick}
                  disabled={
                    !isOk || isSubmitDisabled || isFeeQuoteMissing || (needsRiskConfirmation && !isRiskConfirmed)
                  }
                  className="order-1"
                >
                  {isSubmitLoading ? <Spinner className="size-5" /> : 'Continue'}
                </Button>
              )
            }}
          </CheckWallet>
        </TxCardActions>
      </TxCard>
    </>
  )
}

const useSafeTx = () => useContext(SafeTxContext).safeTx
const useSafeTxError = () => useContext(SafeTxContext).safeTxError

export default madProps(ReviewTransactionContent, {
  safeTx: useSafeTx,
  safeTxError: useSafeTxError,
  safeShield: useSafeShield,
})
