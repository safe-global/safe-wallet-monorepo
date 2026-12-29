import type { PendingTransactionDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { QueuedAllowlistPolicy } from '@safe-global/views/features/spaces/components/Policies/types'

type QueuedTransactionFields = Pick<
  QueuedAllowlistPolicy,
  'safeTxHash' | 'nonce' | 'confirmationsSubmitted' | 'confirmationsRequired' | 'proposedAt' | 'proposer'
>

export const toQueuedTransactionFields = (transaction: PendingTransactionDto): QueuedTransactionFields => ({
  safeTxHash: transaction.safeTxHash,
  nonce: transaction.nonce,
  confirmationsSubmitted: transaction.confirmations,
  confirmationsRequired: transaction.confirmationsRequired,
  proposedAt: transaction.proposedAt,
  ...(transaction.proposer && { proposer: transaction.proposer }),
})
