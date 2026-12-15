import React, { useContext, useEffect, type ReactNode } from 'react'
import type { SafeTransaction } from '@safe-global/types-kit'
import useTxStepper from '@/components/tx-flow/useTxStepper'
import SafeTxProvider, { SafeTxContext } from '@/components/tx-flow/SafeTxProvider'
import { TxInfoProvider } from '@/components/tx-flow/TxInfoProvider'
import TxFlowProvider, { type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'
import { TxFlowContent } from '@/components/tx-flow/common/TxFlowContent'
import { SlotProvider } from '@/components/tx-flow/slots'
import { SafeShieldProvider } from '@/features/safe-shield/SafeShieldContext'
import { MOCK_SAFE_TX_DATA, NestedConfirmTxReceipt, PrototypeOptions } from './NestedConfirmTxReceipt'
import { NestedIdealReceipt } from './NestedIdealReceipt'
import { SignerSelect, BalanceChanges, RiskConfirmation } from '@/components/tx-flow/features'
import { PrototypeFees, PrototypeWorkspaceNote } from './NestedConfirmExtras'

// Stands in for the send form, which would have built this transaction
const SeedSafeTx = () => {
  const { safeTx, setSafeTx } = useContext(SafeTxContext)
  useEffect(() => {
    if (!safeTx) setSafeTx({ data: MOCK_SAFE_TX_DATA, signatures: new Map() } as unknown as SafeTransaction)
  }, [safeTx, setSafeTx])
  return null
}

// Prototype wrapper: the production tx-flow providers around the signing step
export const NestedPrototypeTxFlow = (txLayoutProps: TxFlowContextType['txLayoutProps'] & { children?: ReactNode }) => {
  const { step, data, nextStep, prevStep } = useTxStepper(undefined)
  const { ideal } = useContext(PrototypeOptions)

  return (
    <SafeTxProvider>
      <TxInfoProvider>
        <SafeShieldProvider>
          <SlotProvider>
            <TxFlowProvider
              step={step}
              data={data}
              nextStep={nextStep}
              prevStep={prevStep}
              progress={100}
              txLayoutProps={{ ...txLayoutProps, hideProgress: true }}
            >
              {ideal && <SeedSafeTx />}
              {ideal ? (
                <TxFlowContent>
                  <NestedIdealReceipt step="confirm">
                    <PrototypeWorkspaceNote />
                    <BalanceChanges />
                    <PrototypeFees />
                    <SignerSelect />
                    <RiskConfirmation />
                  </NestedIdealReceipt>
                  <NestedIdealReceipt />
                </TxFlowContent>
              ) : (
                <TxFlowContent>
                  <NestedConfirmTxReceipt />
                </TxFlowContent>
              )}
            </TxFlowProvider>
          </SlotProvider>
        </SafeShieldProvider>
      </TxInfoProvider>
    </SafeTxProvider>
  )
}
