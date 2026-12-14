import { isFeeCollector } from '../constants'

/** With a gas price, `execTransaction` refunds the Safe's funds to `refundReceiver` (the executor if zero), whatever the inner call does. */
export const paysUntrustedRefund = ({
  gasPrice,
  refundReceiver,
}: {
  gasPrice?: string | null
  refundReceiver?: string | null
}): boolean => {
  if (!gasPrice || BigInt(gasPrice) === 0n) return false
  return !refundReceiver || !isFeeCollector(refundReceiver)
}
