import type { GuardSlots } from '../services/readGuardSlots'
import type { GuardSlotsArgs } from '../store/guardSlotsApi'
import { useCappedReread } from './useCappedReread'

const RECENT_TRANSACTION_MS = 5 * 60_000
const MAX_REREADS = 1
const MAX_REREADS_ON_FAILURE = 3

type GuardSlotsRead = { currentData?: GuardSlots; error?: unknown; refetch: () => void }

/** Reads once more when the last transaction of the Safe is recent: the RPC node may still be a block behind. */
export const useRereadAfterTransaction = (
  args: GuardSlotsArgs,
  { currentData, error, refetch }: GuardSlotsRead,
): void => {
  // Unix seconds: the last change of the latest executed transaction, or its execution
  const lastTransactionAt = Number(args.txHistoryTag) * 1000
  const isRecent = Date.now() - lastTransactionAt < RECENT_TRANSACTION_MS
  const maxRereads = error ? MAX_REREADS_ON_FAILURE : MAX_REREADS

  useCappedReread(!!currentData && isRecent, JSON.stringify(args), refetch, maxRereads)
}
