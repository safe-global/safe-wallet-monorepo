import { decodeMultiSendData } from '@safe-global/protocol-kit'
import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'
import { isOfficialMultiSendCallOnly } from '@/features/policy-guard/public/services/officialMultiSend'
import { isMultiSendCalldata } from '@/utils/transaction-calldata'

/** The calls of a batch, which is a delegate call to an official MultiSendCallOnly; any other transaction is one call. */
export const toTransactionCalls = (chainId: string, call: MetaTransactionData): MetaTransactionData[] => {
  const isBatch =
    call.operation === OperationType.DelegateCall &&
    isOfficialMultiSendCallOnly(chainId, call.to) &&
    isMultiSendCalldata(call.data)
  if (!isBatch) return [call]
  try {
    return decodeMultiSendData(call.data)
  } catch {
    return [call]
  }
}
