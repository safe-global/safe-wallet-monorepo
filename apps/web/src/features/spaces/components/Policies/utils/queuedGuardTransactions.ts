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
import { isGuardSetterCall } from '@/features/policy-guard/public/services/guardExit'
import { toMetaTransactionData, toTransactionCalls } from '@/features/policy-guard/public/services/transactionCalls'
import {
  isCustomTxInfo,
  isMultiSendTxInfo,
  isMultisigDetailedExecutionInfo,
  isSettingsChangeTxInfo,
  isTransactionQueuedItem,
} from '@/utils/transaction-guards'

/**
 * A queued transaction that requests, applies or cancels a change on the guard, or sets a guard of the Safe, as the
 * reject flow of its Safe needs it.
 */
export type QueuedGuardTransaction = {
  safeTxHash: string
  nonce: number
  /** Only the proposer can delete the transaction from the queue. */
  proposer?: string
  /** The roots it applies, lower-cased: an expired change is only known by its root. */
  appliedRoots: string[]
  /** It sets, replaces or removes a guard of the Safe. */
  setsGuard: boolean
}

const GUARD_SETTER_METHODS = ['setGuard', 'setModuleGuard']

const canChangeGuard = ({ txInfo }: Transaction, guardAddress: string): boolean => {
  if (isSettingsChangeTxInfo(txInfo)) {
    return GUARD_SETTER_METHODS.includes(txInfo.dataDecoded.method)
  }

  return isCustomTxInfo(txInfo) && (isMultiSendTxInfo(txInfo) || sameAddress(txInfo.to.value, guardAddress))
}

/** The queued transactions that can change the guard or its rules: a call to it, a guard setter of the Safe, or a batch. */
export const getGuardCallCandidates = (page: QueuedItemPage | undefined, guardAddress: string): Transaction[] =>
  (page?.results ?? [])
    .filter(isTransactionQueuedItem)
    .map((item) => item.transaction)
    .filter((transaction) => canChangeGuard(transaction, guardAddress))

const changesConfiguration = (call: MetaTransactionData): boolean =>
  [getRequestedRoot, getAppliedRoot, getInvalidatedRoot].some((getRoot) => getRoot(call) !== undefined)

/** `undefined` when the transaction changes neither the rules on the guard nor a guard of the Safe. */
export const toQueuedGuardTransaction = (
  { chainId, guardAddress }: { chainId: string; guardAddress: string },
  { safeAddress, txData, detailedExecutionInfo }: TransactionDetails,
): QueuedGuardTransaction | undefined => {
  if (!txData || !isMultisigDetailedExecutionInfo(detailedExecutionInfo)) {
    return undefined
  }

  const calls = toTransactionCalls(chainId, toMetaTransactionData(txData)).filter(
    (call) => (call.operation ?? OperationType.Call) === OperationType.Call,
  )
  const guardCalls = calls.filter((call) => sameAddress(call.to, guardAddress))
  const setsGuard = calls.some((call) => isGuardSetterCall(call, safeAddress))
  if (!setsGuard && !guardCalls.some(changesConfiguration)) {
    return undefined
  }

  const { safeTxHash, nonce } = detailedExecutionInfo
  const appliedRoots = guardCalls.map(getAppliedRoot).filter((root) => root !== undefined)
  const proposer = detailedExecutionInfo.proposedByDelegate ?? detailedExecutionInfo.proposer
  return { safeTxHash, nonce, ...(proposer && { proposer: proposer.value }), appliedRoots, setsGuard }
}
