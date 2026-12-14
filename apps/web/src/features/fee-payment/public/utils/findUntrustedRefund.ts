import { decodeMultiSendData } from '@safe-global/protocol-kit'
import { Safe__factory } from '@safe-global/utils/types/contracts'
import { EXEC_TRANSACTION_SELECTOR } from '@/services/tx/nestedTxEnvelope'
import { isFeeCollector } from '../constants'

export type Refund = { gasPrice?: string | null; refundReceiver?: string | null }

const MULTI_SEND_SELECTOR = '0x8d80ff0a'

const safeInterface = Safe__factory.createInterface()

/** With a gas price, `execTransaction` refunds the Safe's funds to `refundReceiver` (the executor if zero), whatever the inner call does. */
const paysUntrustedRefund = ({ gasPrice, refundReceiver }: Refund): boolean => {
  if (!gasPrice || BigInt(gasPrice) === 0n) return false
  return !refundReceiver || !isFeeCollector(refundReceiver)
}

const innerCallData = (data: string): string[] =>
  data.startsWith(MULTI_SEND_SELECTOR) ? decodeMultiSendData(data).map((call) => call.data) : [data]

const decodeNestedRefunds = (data: string): Refund[] => {
  try {
    return innerCallData(data)
      .filter((callData) => callData.startsWith(EXEC_TRANSACTION_SELECTOR))
      .map((callData) => {
        const { gasPrice, refundReceiver } = safeInterface.decodeFunctionData('execTransaction', callData)
        return { gasPrice: gasPrice.toString(), refundReceiver }
      })
  } catch {
    // The contracts revert on calldata that doesn't decode, so it pays no refund
    return []
  }
}

/** The first gas refund to an address that isn't a fee collector, in the transaction or in a nested Safe transaction it executes. */
export const findUntrustedRefund = (tx: Refund & { data?: string | null }): Refund | undefined =>
  [tx, ...decodeNestedRefunds(tx.data ?? '0x')].find(paysUntrustedRefund)
