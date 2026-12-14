import { dataLength, dataSlice, getAddress, isHexString, toBigInt } from 'ethers'
import { decodeMultiSendData } from '@safe-global/protocol-kit'
import { EXEC_TRANSACTION_SELECTOR } from '@/services/tx/nestedTxEnvelope'
import { isMultiSendCalldata } from '@/utils/transaction-calldata'
import { isFeeCollector } from '../constants'

type Refund = { gasPrice?: string | null; refundReceiver?: string | null }

export type UntrustedRefund = { kind: 'untrusted'; refundReceiver?: string | null } | { kind: 'unreadable' }

const UNREADABLE: UntrustedRefund = { kind: 'unreadable' }
const MAX_MULTISEND_DEPTH = 4
const SELECTOR_SIZE = 4
const WORD_SIZE = 32
const GAS_PRICE_WORD = 6
const REFUND_RECEIVER_WORD = 8
const EXEC_TRANSACTION_HEAD_SIZE = SELECTOR_SIZE + 10 * WORD_SIZE

/** With a gas price, `execTransaction` refunds the Safe's funds to `refundReceiver` (the executor if zero), whatever the inner call does. */
const toUntrustedRefund = ({ gasPrice, refundReceiver }: Refund): UntrustedRefund | undefined => {
  if (!gasPrice || BigInt(gasPrice) === 0n) return
  if (refundReceiver && isFeeCollector(refundReceiver)) return
  return { kind: 'untrusted', refundReceiver }
}

const readWord = (data: string, index: number): string => {
  const start = SELECTOR_SIZE + index * WORD_SIZE
  return dataSlice(data, start, start + WORD_SIZE)
}

// Reads the head words the way the contract does, so calldata a strict ABI decoder rejects is still checked
const checkExecTransaction = (data: string): UntrustedRefund | undefined => {
  if (!isHexString(data, true) || dataLength(data) < EXEC_TRANSACTION_HEAD_SIZE) return UNREADABLE
  return toUntrustedRefund({
    gasPrice: toBigInt(readWord(data, GAS_PRICE_WORD)).toString(),
    refundReceiver: getAddress(dataSlice(readWord(data, REFUND_RECEIVER_WORD), WORD_SIZE - 20)),
  })
}

const decodeBatch = (data: string): string[] | undefined => {
  try {
    return decodeMultiSendData(data).map((call) => call.data)
  } catch {
    return undefined
  }
}

const checkCall = (data: string, depth: number): UntrustedRefund | undefined => {
  const lowerData = data.toLowerCase()
  if (lowerData.startsWith(EXEC_TRANSACTION_SELECTOR)) return checkExecTransaction(lowerData)
  if (!isMultiSendCalldata(lowerData)) return
  if (depth >= MAX_MULTISEND_DEPTH) return UNREADABLE

  const calls = decodeBatch(lowerData)
  if (!calls) return UNREADABLE
  for (const call of calls) {
    const untrustedRefund = checkCall(call, depth + 1)
    if (untrustedRefund) return untrustedRefund
  }
}

/**
 * Finds a gas refund to an address that isn't a fee collector, paid by the transaction or by a Safe transaction
 * it executes, directly or inside a MultiSend. Nested calldata that can't be read counts as unreadable, never as safe.
 */
export const findUntrustedRefund = (tx: Refund & { data?: string | null }): UntrustedRefund | undefined =>
  toUntrustedRefund(tx) ?? checkCall(tx.data ?? '0x', 0)
