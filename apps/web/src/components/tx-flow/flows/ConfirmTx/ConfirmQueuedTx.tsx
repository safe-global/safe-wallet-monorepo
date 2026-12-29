import { useContext, type ReactElement } from 'react'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { ReviewTransactionProps } from '@/components/tx/ReviewTransactionV2'
import { useIsPolicySetupTransaction } from '@/features/policy-guard/public/hooks/useIsPolicySetupTransaction'
import PolicyGuardRules from '@/features/spaces/public/components/PolicyGuardRules'
import RequestedConfigurations from '@/features/spaces/public/components/RequestedConfigurations'
import ConfirmProposedTx from './ConfirmProposedTx'

/** A policy setup shows its configurations instead of the batch's actions; other transactions show what they request. */
const ConfirmQueuedTx = ({ children, withMultisend, ...props }: ReviewTransactionProps): ReactElement => {
  const transaction = useContext(SafeTxContext).safeTx?.data
  const isPolicySetupTx = useIsPolicySetupTransaction(transaction)

  return (
    <ConfirmProposedTx {...props} withMultisend={isPolicySetupTx ? false : withMultisend}>
      {children}
      {isPolicySetupTx ? (
        <PolicyGuardRules transaction={transaction} />
      ) : (
        <RequestedConfigurations transaction={transaction} />
      )}
    </ConfirmProposedTx>
  )
}

export default ConfirmQueuedTx
