import { type ReactNode, useContext, useEffect } from 'react'
import { TxFlowContext, type TxFlowContextType } from '../tx-flow/TxFlowProvider'

export type TxFlowStepProps = TxFlowContextType['txLayoutProps'] & { children?: ReactNode }

/**
 * TxFlowStep is a component that allows you to set the layout properties for a transaction flow step.
 * It uses the TxFlowContext to update the layout properties when the component is mounted.
 */
export const TxFlowStep = ({ children, ...txLayoutProps }: TxFlowStepProps) => {
  const { updateTxLayoutProps } = useContext(TxFlowContext)

  // biome-ignore lint/correctness/useExhaustiveDependencies: suppressed before the move to Biome
  useEffect(() => {
    updateTxLayoutProps(txLayoutProps)
  }, [txLayoutProps.subtitle, txLayoutProps.title])

  return <>{children}</>
}
