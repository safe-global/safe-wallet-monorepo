import { useContext, type ReactElement } from 'react'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { ReviewTransactionProps } from '@/components/tx/ReviewTransactionV2'
import { useIsPolicySetupTransaction } from '@/features/policy-guard/public/hooks/usePolicyGuardTransaction'
import PolicyGuardRules from '@/features/spaces/public/components/PolicyGuardRules'
import ConfirmProposedTx from './ConfirmProposedTx'

/** The queue's review: the proposed transaction, then the rules of a transaction that only sets a policy up, in place of the batch's actions. */
const ConfirmQueuedTx = ({ children, withMultisend, ...props }: ReviewTransactionProps): ReactElement => {
  const transaction = useContext(SafeTxContext).safeTx?.data
  const isPolicyGuardTx = useIsPolicySetupTransaction(transaction)

  return (
    <ConfirmProposedTx {...props} withMultisend={isPolicyGuardTx ? false : withMultisend}>
      {children}
      {isPolicyGuardTx && <PolicyGuardRules transaction={transaction} />}
    </ConfirmProposedTx>
  )
}

export default ConfirmQueuedTx
