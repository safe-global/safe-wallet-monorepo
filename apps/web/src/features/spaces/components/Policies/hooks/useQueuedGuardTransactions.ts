import { useMemo } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import type { PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'
import { POLLING_INTERVAL } from '@/config/constants'
import type { QueueUnknown } from '../AllowlistDrawer/resolveState'
import { useGetQueuedGuardTransactionsQuery } from '../store/queuedGuardTransactionsApi'
import type { QueuedGuardTransaction } from '../utils/queuedGuardTransactions'

export type QueuedGuardTransactions = {
  /** In queue order, so the first one runs first. */
  transactions: QueuedGuardTransaction[]
  /** Set while the queue may hold more than `transactions`. */
  unknown?: QueueUnknown
  retry?: () => void
}

const NOT_ASKED: QueuedGuardTransactions = { transactions: [] }

/** Without a guard the queue is not read. */
export const useQueuedGuardTransactions = (
  { chainId, address: safeAddress }: PolicySafe,
  guardAddress: string | undefined,
): QueuedGuardTransactions => {
  const {
    currentData: read,
    error,
    isFetching,
    refetch,
  } = useGetQueuedGuardTransactionsQuery(guardAddress ? { chainId, safeAddress, guardAddress } : skipToken, {
    pollingInterval: POLLING_INTERVAL,
    skipPollingIfUnfocused: true,
  })

  return useMemo(() => {
    if (!guardAddress) {
      return NOT_ASKED
    }
    const isKnown = read && !read.isIncomplete && !error

    return {
      transactions: read?.transactions ?? [],
      ...(!isKnown && { unknown: isFetching ? 'loading' : 'failed', retry: refetch }),
    }
  }, [guardAddress, read, error, isFetching, refetch])
}
