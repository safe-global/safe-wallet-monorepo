import useSafeInfo from '@/hooks/useSafeInfo'
import { useCappedReread } from './useCappedReread'

const MAX_REREADS = 1
const RECENT_TRANSACTION_MS = 5 * 60_000

/** Reads once more when the last transaction of the open Safe is recent: the RPC node may still be a block behind. */
export const useRereadAfterTransaction = (hasRead: boolean, refetch: () => void): void => {
  const { safe, safeAddress } = useSafeInfo()
  // CGW's txHistoryTag is the time of the last transaction in unix seconds
  const lastTransactionAt = Number(safe.txHistoryTag) * 1000
  const isRecent = Date.now() - lastTransactionAt < RECENT_TRANSACTION_MS

  useCappedReread(hasRead && isRecent, `${safe.chainId}:${safeAddress}:${lastTransactionAt}`, refetch, MAX_REREADS)
}
