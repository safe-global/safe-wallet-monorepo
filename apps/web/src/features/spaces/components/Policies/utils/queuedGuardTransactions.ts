import type {
  QueuedItemPage,
  Transaction,
  TransactionDetails,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import {
  getAppliedRoot,
  getInvalidatedRoot,
  getRequestedRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { toMetaTransactionData, toTransactionCalls } from '@/features/policy-guard/public/services/transactionCalls'
import {
  isCustomTxInfo,
  isMultiSendTxInfo,
  isMultisigDetailedExecutionInfo,
  isTransactionQueuedItem,
} from '@/utils/transaction-guards'

/** A queued transaction that requests, applies or cancels a change on the guard, as the reject flow of its Safe needs it. */
export type QueuedGuardTransaction = {
  safeTxHash: string
  nonce: number
  /** Only the proposer can delete the transaction from the queue. */
  proposer?: string
  /** The roots it applies, lower-cased: an expired change is only known by its root. */
  appliedRoots: string[]
}

/** The queued transactions that can carry a call to the guard: a call to it, or a batch. */
export const getGuardCallCandidates = (page: QueuedItemPage | undefined, guardAddress: string): Transaction[] =>
  (page?.results ?? [])
    .filter(isTransactionQueuedItem)
    .map((item) => item.transaction)
    .filter(
      ({ txInfo }) =>
        isCustomTxInfo(txInfo) && (isMultiSendTxInfo(txInfo) || sameAddress(txInfo.to.value, guardAddress)),
    )

const changesConfiguration = (call: MetaTransactionData): boolean =>
  [getRequestedRoot, getAppliedRoot, getInvalidatedRoot].some((getRoot) => getRoot(call) !== undefined)

/** `undefined` when the transaction requests, applies or cancels nothing on the guard. */
export const toQueuedGuardTransaction = (
  { chainId, guardAddress }: { chainId: string; guardAddress: string },
  { txData, detailedExecutionInfo }: TransactionDetails,
): QueuedGuardTransaction | undefined => {
  if (!txData || !isMultisigDetailedExecutionInfo(detailedExecutionInfo)) {
    return undefined
  }

  const guardCalls = toTransactionCalls(chainId, toMetaTransactionData(txData)).filter(
    (call) => (call.operation ?? OperationType.Call) === OperationType.Call && sameAddress(call.to, guardAddress),
  )
  if (!guardCalls.some(changesConfiguration)) {
    return undefined
  }

  const { safeTxHash, nonce } = detailedExecutionInfo
  const appliedRoots = guardCalls.map(getAppliedRoot).filter((root) => root !== undefined)
  const proposer = detailedExecutionInfo.proposedByDelegate ?? detailedExecutionInfo.proposer
  return { safeTxHash, nonce, ...(proposer && { proposer: proposer.value }), appliedRoots }
}
