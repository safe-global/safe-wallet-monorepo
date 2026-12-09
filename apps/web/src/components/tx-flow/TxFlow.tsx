import { useCallback, useMemo, useState, type ComponentType, type ReactNode } from 'react'
import useTxStepper from './useTxStepper'
import SafeTxProvider from './SafeTxProvider'
import { TxInfoProvider } from './TxInfoProvider'
import TxFlowProvider, { type TxFlowProviderProps, type TxFlowContextType } from './TxFlowProvider'
import FeePayerProvider from './FeePayerProvider'
import { TxFlowContent } from './common/TxFlowContent'
import ReviewTransaction, { type ReviewTransactionProps } from '../tx/ReviewTransactionV2'
import { ConfirmTxReceipt } from '../tx/ConfirmTxReceipt'
import { ExecuteTxStep } from '../tx/ExecuteTxStep'
import TxNote from '@/components/tx-flow/features/TxNote'
import WorkspaceNoteDraftProvider from '@/features/tx-notes/public/components/WorkspaceNoteDraftProvider'
import SignerSelect from '@/components/tx-flow/features/SignerSelect'
import BalanceChanges from '@/components/tx-flow/features/BalanceChanges'
import FeeCard from '@/components/tx-flow/features/FeeCard'
import RiskConfirmation from '@/components/tx-flow/features/RiskConfirmation'
import Batching from '@/components/tx-flow/actions/Batching'
import ComboSubmit from '@/components/tx-flow/actions/ComboSubmit'
import Counterfactual from '@/components/tx-flow/actions/Counterfactual'
import Execute from '@/components/tx-flow/actions/Execute'
import ExecuteThroughRole from '@/components/tx-flow/actions/ExecuteThroughRole'
import Propose from '@/components/tx-flow/actions/Propose'
import Sign from '@/components/tx-flow/actions/Sign'
import { SlotProvider } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import { useTrackTimeSpent } from '@/components/tx/shared/tracking'
import { SafeShieldProvider } from '@/features/safe-shield/public/components/SafeShieldProvider'
import type { SubmitCallback, SubmitCallbackProps } from '@safe-global/views/components/tx-flow/types'
import LedgerHashComparison from '@/features/ledger/public/components/LedgerHashComparison'
import { useHasFeature } from '@/hooks/useChains'
import { FEATURES } from '@safe-global/utils/utils/chains'

export type { SubmitCallback } from '@safe-global/views/components/tx-flow/types'
export type SubmitCallbackWithData<T> = (args: SubmitCallbackProps & { data?: T }) => void

type TxFlowProps<T extends unknown> = {
  children?: ReactNode[] | ReactNode
  initialData?: T
  onSubmit?: SubmitCallbackWithData<T>
  txId?: TxFlowProviderProps<T>['txId']
  txNonce?: TxFlowProviderProps<T>['txNonce']
  onlyExecute?: TxFlowProviderProps<T>['onlyExecute']
  isExecutable?: TxFlowProviderProps<T>['isExecutable']
  isRejection?: TxFlowProviderProps<T>['isRejection']
  isBatch?: TxFlowProviderProps<T>['isBatch']
  isBatchable?: TxFlowProviderProps<T>['isBatchable']
  declared?: TxFlowProviderProps<T>['declared']
  renderFinish?: TxFlowProviderProps<T>['renderFinish']
  ReviewTransactionComponent?: ComponentType<ReviewTransactionProps>
  eventCategory?: string
  /** Prototype stories: opens the flow on a later step, with `initialData` filled */
  initialStep?: number
} & TxFlowContextType['txLayoutProps']

/**
 * TxFlow component is a wrapper for the transaction flow, providing context and state management.
 * It uses various providers to manage the transaction state and security context.
 * The component also handles the transaction steps and progress.
 * It accepts children components to be rendered within the flow.
 */
export const TxFlow = <T extends unknown>({
  children = [],
  initialData,
  txId,
  txNonce,
  onSubmit,
  onlyExecute,
  isExecutable,
  isRejection,
  isBatch,
  isBatchable,
  declared,
  renderFinish,
  ReviewTransactionComponent = ReviewTransaction,
  eventCategory,
  initialStep,
  ...txLayoutProps
}: TxFlowProps<T>) => {
  const { step, data, nextStep, prevStep } = useTxStepper(initialData, eventCategory, initialStep)
  const isWorkspaceNotes = useHasFeature(FEATURES.WORKSPACE_NOTES) === true

  const childrenArray = Array.isArray(children) ? children : [children]
  const [signedTxId, setSignedTxId] = useState<string>()
  // A queued tx the wallet can only execute is already fully signed, so it skips the signing receipt
  const isReadyToExecute = !!txId && !!onlyExecute && !!isExecutable
  const stepCount = childrenArray.length + (signedTxId ? 3 : 2)

  const progress = useMemo(() => Math.round(((step + 1) / stepCount) * 100), [step, stepCount])

  const trackTimeSpent = useTrackTimeSpent()

  const handleFlowSubmit = useCallback<SubmitCallback>(
    (props) => {
      onSubmit?.({ ...props, data })
      trackTimeSpent()
    },
    [onSubmit, data, trackTimeSpent],
  )

  const handleContinueToExecute = useCallback(
    (txId: string) => {
      setSignedTxId(txId)
      nextStep()
    },
    [nextStep],
  )

  return (
    <SafeTxProvider txId={txId}>
      <TxInfoProvider>
        <SafeShieldProvider>
          <SlotProvider>
            <TxFlowProvider
              step={step}
              data={data}
              nextStep={nextStep}
              prevStep={prevStep}
              progress={progress}
              txId={txId}
              txNonce={txNonce}
              txLayoutProps={txLayoutProps}
              onlyExecute={onlyExecute}
              isExecutable={isExecutable}
              isRejection={isRejection}
              isBatch={isBatch}
              isBatchable={isBatchable}
              declared={declared}
              onContinueToExecute={handleContinueToExecute}
              renderFinish={renderFinish}
            >
              <FeePayerProvider>
                <WorkspaceNoteDraftProvider>
                  <TxFlowContent>
                    {...childrenArray}

                    <ReviewTransactionComponent onSubmit={() => nextStep()}>
                      {isWorkspaceNotes && <TxNote />}
                      <BalanceChanges />
                      <FeeCard />
                      {!isWorkspaceNotes && <TxNote />}
                      <SignerSelect />
                      <RiskConfirmation />
                    </ReviewTransactionComponent>

                    {isReadyToExecute ? (
                      <ExecuteTxStep />
                    ) : (
                      <ConfirmTxReceipt onSubmit={handleFlowSubmit}>
                        <Counterfactual />

                        <ComboSubmit>
                          <Sign />
                          <Execute />
                          <ExecuteThroughRole />
                          <Batching />
                        </ComboSubmit>

                        <Propose />
                      </ConfirmTxReceipt>
                    )}

                    {signedTxId && <ExecuteTxStep afterSigning />}
                  </TxFlowContent>
                </WorkspaceNoteDraftProvider>
              </FeePayerProvider>
              <LedgerHashComparison />
            </TxFlowProvider>
          </SlotProvider>
        </SafeShieldProvider>
      </TxInfoProvider>
    </SafeTxProvider>
  )
}
