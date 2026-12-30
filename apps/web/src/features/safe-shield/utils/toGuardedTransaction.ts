import partition from 'lodash/partition'
import { ERC20__factory, ERC721__factory } from '@safe-global/utils/types/contracts'
import type { GuardCheckTransaction } from '@safe-global/utils/services/policy-guard'
import { OperationType, type MetaTransactionData, type SafeTransaction } from '@safe-global/types-kit'
import { toTransactionCalls } from '@/features/policy-guard/public/services/transactionCalls'

export type TransferMethod = 'native' | 'transfer' | 'transferFrom' | 'safeTransferFrom'

export type GuardedCall = { call: GuardCheckTransaction }

export type GuardedTransfer = GuardedCall & { recipient: string; method: TransferMethod }

export type GuardedTransaction = {
  /** The one call the guard sees; a batch stays one DELEGATECALL to MultiSend. */
  call: GuardCheckTransaction
  transfers: GuardedTransfer[]
  /** The calls that are not a transfer, e.g. an approval. */
  otherCalls: GuardedCall[]
}

const erc20Interface = ERC20__factory.createInterface()
const erc721Interface = ERC721__factory.createInterface()
const APPROVE_SELECTOR = erc20Interface.getFunction('approve').selector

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

export const isApproval = ({ call }: GuardedCall): boolean => call.data.startsWith(APPROVE_SELECTOR)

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
  const calls = toTransactionCalls(chainId, { to, value, data, operation })
  const [transferCalls, otherCalls] = partition(calls, (call) => toGuardedTransfers(call).length > 0)

  return {
    call: { to, value, data, operation, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver },
    transfers: transferCalls.flatMap(toGuardedTransfers),
    otherCalls: otherCalls.map(({ to, value, data, operation = OperationType.Call }) => ({
      call: { to, value, data, operation },
    })),
  }
}
