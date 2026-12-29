import type {
  QueuedItemPage,
  Transaction,
  TransactionDetails,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { OperationType } from '@safe-global/types-kit'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { getAppliedRoot } from '@/features/policy-guard/public/services/policyGuardEncoders'
import { toMetaTransactionData, toTransactionCalls } from '@/features/policy-guard/public/services/transactionCalls'
import {
  isCustomTxInfo,
  isMultiSendTxInfo,
  isMultisigDetailedExecutionInfo,
  isTransactionQueuedItem,
} from '@/utils/transaction-guards'

/** A queued `applyConfiguration`, as the reject flow of its Safe needs it. */
export type QueuedApply = {
  safeTxHash: string
  nonce: number
  /** Only the proposer can delete the transaction from the queue. */
  proposer?: string
}

/** The queued transactions that can carry an `applyConfiguration` of the guard: a call to it, or a batch. */
export const getApplyCandidates = (page: QueuedItemPage | undefined, guardAddress: string): Transaction[] =>
  (page?.results ?? [])
    .filter(isTransactionQueuedItem)
    .map((item) => item.transaction)
    .filter(
      ({ txInfo }) =>
        isCustomTxInfo(txInfo) && (isMultiSendTxInfo(txInfo) || sameAddress(txInfo.to.value, guardAddress)),
    )

/** The transaction as the apply of one of `roots`: it calls `applyConfiguration` on the guard with rules that hash to it. */
export const toQueuedApply = (
  { chainId, guardAddress, roots }: { chainId: string; guardAddress: string; roots: string[] },
  { txData, detailedExecutionInfo }: TransactionDetails,
): QueuedApply | undefined => {
  if (!txData || !isMultisigDetailedExecutionInfo(detailedExecutionInfo)) {
    return undefined
  }

  const appliesRoot = toTransactionCalls(chainId, toMetaTransactionData(txData)).some(
    (call) =>
      (call.operation ?? OperationType.Call) === OperationType.Call &&
      sameAddress(call.to, guardAddress) &&
      roots.some((root) => getAppliedRoot(call) === root.toLowerCase()),
  )
  if (!appliesRoot) {
    return undefined
  }

  const { safeTxHash, nonce } = detailedExecutionInfo
  const proposer = detailedExecutionInfo.proposedByDelegate ?? detailedExecutionInfo.proposer
  return { safeTxHash, nonce, ...(proposer && { proposer: proposer.value }) }
}
