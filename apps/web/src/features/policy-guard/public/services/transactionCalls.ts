import { decodeMultiSendData } from '@safe-global/protocol-kit'
import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'
import type { TransactionData } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { isOfficialMultiSendCallOnly } from './officialMultiSend'
import { isMultiSendCalldata } from '@/utils/transaction-calldata'

/** The calls of a batch, which is a delegate call to an official MultiSendCallOnly; any other transaction is one call. */
export const toTransactionCalls = (chainId: string, call: MetaTransactionData): MetaTransactionData[] => {
  const isBatch =
    call.operation === OperationType.DelegateCall &&
    isOfficialMultiSendCallOnly(chainId, call.to) &&
    isMultiSendCalldata(call.data)
  if (!isBatch) {
    return [call]
  }
  try {
    return decodeMultiSendData(call.data)
  } catch {
    return [call]
  }
}

/** A transaction as CGW serves it, in the shape the protocol kit and {@link toTransactionCalls} take. */
export const toMetaTransactionData = (txData: TransactionData): MetaTransactionData => ({
  to: txData.to.value,
  value: txData.value ?? '0',
  data: txData.hexData ?? '0x',
  operation: txData.operation,
})
