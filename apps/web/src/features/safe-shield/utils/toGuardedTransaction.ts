import { ERC20__factory, ERC721__factory } from '@safe-global/utils/types/contracts'
import type { GuardCheckTransaction } from '@safe-global/utils/services/policy-guard'
import { OperationType, type MetaTransactionData, type SafeTransaction } from '@safe-global/types-kit'
import { toTransactionCalls } from '@/features/policy-guard/public/services/transactionCalls'

export type TransferMethod = 'native' | 'transfer' | 'transferFrom' | 'safeTransferFrom'

export type GuardedTransfer = { recipient: string; method: TransferMethod; call: GuardCheckTransaction }

export type GuardedTransaction = {
  /** The one call the guard sees; a batch stays one DELEGATECALL to MultiSend. */
  call: GuardCheckTransaction
  transfers: GuardedTransfer[]
}

const erc20Interface = ERC20__factory.createInterface()
const erc721Interface = ERC721__factory.createInterface()

const decodeTokenTransfer = (data: string): Pick<GuardedTransfer, 'recipient' | 'method'> | undefined => {
  try {
    const erc20Call = erc20Interface.parseTransaction({ data })
    if (erc20Call?.name === 'transfer') {
      return { recipient: erc20Call.args[0], method: 'transfer' }
    }
    // An ERC-20 transferFrom has the same selector as the ERC-721 one
    const fromCall = erc721Interface.parseTransaction({ data })
    if (fromCall?.name === 'transferFrom' || fromCall?.name === 'safeTransferFrom') {
      return { recipient: fromCall.args[1], method: fromCall.name }
    }
  } catch {
    return undefined
  }
}

export const toGuardedTransfers = ({
  to,
  value,
  data,
  operation = OperationType.Call,
}: MetaTransactionData): GuardedTransfer[] => {
  if (operation !== OperationType.Call) {
    return []
  }
  const call = { to, value, data, operation }
  if (!data || data === '0x') {
    return BigInt(value || '0') > 0n ? [{ recipient: to, method: 'native', call }] : []
  }
  const transfer = decodeTokenTransfer(data)
  return transfer ? [{ ...transfer, call }] : []
}

export const toGuardedTransaction = (chainId: string, { data: txData }: SafeTransaction): GuardedTransaction => {
  const { to, value, data, operation = OperationType.Call } = txData
  const { safeTxGas, baseGas, gasPrice, gasToken, refundReceiver } = txData

  return {
    call: { to, value, data, operation, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver },
    transfers: toTransactionCalls(chainId, { to, value, data, operation }).flatMap(toGuardedTransfers),
  }
}
