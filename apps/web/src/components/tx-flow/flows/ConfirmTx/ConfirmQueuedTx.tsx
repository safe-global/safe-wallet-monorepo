import type { ReactElement } from 'react'
import type { ReviewTransactionProps } from '@/components/tx/ReviewTransactionV2'
import QueuedPolicyRules from '@/features/spaces/public/components/QueuedPolicyRules'
import ConfirmProposedTx from './ConfirmProposedTx'

/** The queue's review: the proposed transaction, then the rules of a call to a policy guard. */
const ConfirmQueuedTx = ({ children, ...props }: ReviewTransactionProps): ReactElement => (
  <ConfirmProposedTx {...props}>
    {children}
    <QueuedPolicyRules />
  </ConfirmProposedTx>
)

export default ConfirmQueuedTx
