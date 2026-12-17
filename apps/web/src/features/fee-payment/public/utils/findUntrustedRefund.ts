import { dataLength, dataSlice, getAddress, isHexString, toBigInt } from 'ethers'
import { decodeMultiSendData } from '@safe-global/protocol-kit'
import { EXEC_TRANSACTION_SELECTOR } from '@/services/tx/nestedTxEnvelope'
import { isMultiSendCalldata } from '@/utils/transaction-calldata'
import { isFeeCollector } from '../constants'

type Refund = { gasPrice?: string | null; refundReceiver?: string | null }

export type UntrustedRefund =
  { kind: 'untrusted'; refundReceiver?: string | null; nested: boolean } | { kind: 'unreadable' }

const UNREADABLE: UntrustedRefund = { kind: 'unreadable' }
export const MAX_NESTING_DEPTH = 5
const SELECTOR_SIZE = 4
const WORD_SIZE = 32
const DATA_OFFSET_WORD = 2
const GAS_PRICE_WORD = 6
const REFUND_RECEIVER_WORD = 8
const EXEC_TRANSACTION_HEAD_SIZE = SELECTOR_SIZE + 10 * WORD_SIZE

/** With a gas price, `execTransaction` refunds the Safe's funds to `refundReceiver` (the executor if zero), whatever the inner call does. */
const isUntrustedRefund = ({ gasPrice, refundReceiver }: Refund): boolean =>
  !!gasPrice && BigInt(gasPrice) !== 0n && !(refundReceiver && isFeeCollector(refundReceiver))

const readWord = (data: string, index: number): string => {
  const start = SELECTOR_SIZE + index * WORD_SIZE
  return dataSlice(data, start, start + WORD_SIZE)
}

const readBytesArgument = (data: string, offsetWord: number): string | undefined => {
  const size = BigInt(dataLength(data))
  const lengthStart = BigInt(SELECTOR_SIZE) + toBigInt(readWord(data, offsetWord))
  if (lengthStart + BigInt(WORD_SIZE) > size) {
    return
  }
  const bytesStart = Number(lengthStart) + WORD_SIZE
  const bytesEnd = BigInt(bytesStart) + toBigInt(dataSlice(data, Number(lengthStart), bytesStart))
  if (bytesEnd > size) {
    return
  }
  return dataSlice(data, bytesStart, Number(bytesEnd))
}

const decodeBatch = (data: string): string[] | undefined => {
  try {
    return decodeMultiSendData(data).map((call) => call.data)
  } catch {
    return undefined
  }
}

// Reads the head words the way the contract does, so calldata a strict ABI decoder rejects is still checked
const checkExecTransaction = (data: string, depth: number): UntrustedRefund | undefined => {
  if (!isHexString(data, true) || dataLength(data) < EXEC_TRANSACTION_HEAD_SIZE) {
    return UNREADABLE
  }
  const refundReceiver = getAddress(dataSlice(readWord(data, REFUND_RECEIVER_WORD), WORD_SIZE - 20))
  if (isUntrustedRefund({ gasPrice: toBigInt(readWord(data, GAS_PRICE_WORD)).toString(), refundReceiver })) {
    return { kind: 'untrusted', refundReceiver, nested: true }
  }
  const innerData = readBytesArgument(data, DATA_OFFSET_WORD)
  return innerData === undefined ? UNREADABLE : checkCall(innerData, depth + 1)
}

const checkMultiSend = (data: string, depth: number): UntrustedRefund | undefined => {
  const calls = decodeBatch(data)
  if (!calls) {
    return UNREADABLE
  }
  for (const call of calls) {
    const untrustedRefund = checkCall(call, depth + 1)
    if (untrustedRefund) {
      return untrustedRefund
    }
  }
}

function checkCall(data: string, depth: number): UntrustedRefund | undefined {
  const lowerData = data.toLowerCase()
  const isExecTransaction = lowerData.startsWith(EXEC_TRANSACTION_SELECTOR)
  if (!isExecTransaction && !isMultiSendCalldata(lowerData)) {
    return
  }
  if (depth >= MAX_NESTING_DEPTH) {
    return UNREADABLE
  }
  return isExecTransaction ? checkExecTransaction(lowerData, depth) : checkMultiSend(lowerData, depth)
}

/**
 * Finds a gas refund to an address that isn't a fee collector, paid by the transaction or by any Safe transaction
 * nested in its calldata, through execTransaction data or MultiSends. Calldata that can't be read counts as unreadable.
 */
export const findUntrustedRefund = (tx: Refund & { data?: string | null }): UntrustedRefund | undefined =>
  isUntrustedRefund(tx)
    ? { kind: 'untrusted', refundReceiver: tx.refundReceiver, nested: false }
    : checkCall(tx.data ?? '0x', 0)
