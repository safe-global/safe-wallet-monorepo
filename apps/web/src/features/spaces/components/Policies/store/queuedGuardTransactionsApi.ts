import type { FetchBaseQueryError } from '@reduxjs/toolkit/query'
import {
  cgwApi,
  type QueuedItemPage,
  type TransactionDetails,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { Errors, logError } from '@/services/exceptions'
import { getTransactionQueue } from '@/services/transactions'
import {
  getGuardCallCandidates,
  toQueuedGuardTransaction,
  type QueuedGuardTransaction,
} from '../utils/queuedGuardTransactions'

const FIRST_PAGE_CURSOR = 'limit=50&offset=0'
export const MAX_QUEUE_PAGES = 5

type QueuedGuardTransactionsArgs = { chainId: string; safeAddress: string; guardAddress: string }

type QueuedGuardTransactionsRead = {
  /** In queue order, so the first one runs first. */
  transactions: QueuedGuardTransaction[]
  /** The queue may hold more than `transactions`: it has further pages, or a transaction could not be read. */
  isIncomplete: boolean
}

type DetailsThunk = ReturnType<typeof cgwApi.endpoints.transactionsGetTransactionByIdV1.initiate>
type DispatchDetails = (action: DetailsThunk) => ReturnType<DetailsThunk>

const readQueue = async (
  chainId: string,
  safeAddress: string,
): Promise<{ items: QueuedItemPage['results']; hasMore: boolean }> => {
  const items: QueuedItemPage['results'] = []
  let next: string | undefined

  for (let page = 0; page < MAX_QUEUE_PAGES; page++) {
    const queue = await getTransactionQueue(chainId, safeAddress, { cursor: FIRST_PAGE_CURSOR }, next)
    items.push(...queue.results)
    next = queue.next ?? undefined
    if (!next) {
      break
    }
  }

  return { items, hasMore: next !== undefined }
}

// Not a forced read: a queued transaction never changes its calls, so the next poll only reads the new ones
const readDetails = async (dispatch: DispatchDetails, chainId: string, id: string): Promise<TransactionDetails> => {
  const query = dispatch(cgwApi.endpoints.transactionsGetTransactionByIdV1.initiate({ chainId, id }))

  try {
    return await query.unwrap()
  } finally {
    query.unsubscribe()
  }
}

export const queuedGuardTransactionsApi = cgwApi.injectEndpoints({
  endpoints: (builder) => ({
    getQueuedGuardTransactions: builder.query<QueuedGuardTransactionsRead, QueuedGuardTransactionsArgs>({
      async queryFn({ chainId, safeAddress, guardAddress }, { dispatch }) {
        try {
          const { items, hasMore } = await readQueue(chainId, safeAddress)
          const candidates = getGuardCallCandidates(items, guardAddress)
          const reads = await Promise.allSettled(candidates.map(({ id }) => readDetails(dispatch, chainId, id)))
          const failures = reads.filter((read) => read.status === 'rejected')
          failures.forEach(({ reason }) => logError(Errors._603, reason))

          const transactions = reads
            .filter((read) => read.status === 'fulfilled')
            .map(({ value }) => toQueuedGuardTransaction({ chainId, guardAddress }, value))
            .filter((transaction) => transaction !== undefined)

          return { data: { transactions, isIncomplete: hasMore || failures.length > 0 } }
        } catch (error) {
          logError(Errors._603, error)
          return { error: error as FetchBaseQueryError }
        }
      },
      keepUnusedDataFor: 0, // read again each time a panel or a setup opens
      providesTags: ['transactions'],
    }),
  }),
})

export const { useGetQueuedGuardTransactionsQuery } = queuedGuardTransactionsApi
