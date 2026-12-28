import { useMemo } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import {
  useLazyTransactionsGetTransactionByIdV1Query,
  useTransactionsGetTransactionQueueV1Query,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'
import useAsync from '@safe-global/utils/hooks/useAsync'
import { Errors, logError } from '@/services/exceptions'
import { POLLING_INTERVAL } from '@/config/constants'
import type { QueueUnknown } from '../AllowlistDrawer/resolveState'
import {
  getGuardCallCandidates,
  toQueuedGuardTransaction,
  type QueuedGuardTransaction,
} from '../utils/queuedGuardTransactions'

export type QueuedGuardTransactions = {
  /** In queue order, so the first one runs first. */
  transactions: QueuedGuardTransaction[]
  /** Set while the queue may hold more than `transactions`. */
  unknown?: QueueUnknown
}

type ReadCandidate = { txId: string; transaction?: QueuedGuardTransaction; isUnread?: true }
type Read = { queueKey: string; candidatesKey: string; candidates: ReadCandidate[] }

const NOT_ASKED: QueuedGuardTransactions = { transactions: [] }

const unknownOf = (read: Read, candidatesKey: string): QueueUnknown | undefined => {
  if (read.candidatesKey !== candidatesKey) {
    return 'loading'
  }

  return read.candidates.some(({ isUnread }) => isUnread) ? 'failed' : undefined
}

/** What was read of the candidates that are still queued, so that a new one does not hide those already known. */
const answerOf = (
  read: Read | undefined,
  { queueKey, candidatesKey, candidateIds }: { queueKey: string; candidatesKey: string; candidateIds: string[] },
): QueuedGuardTransactions => {
  if (read?.queueKey !== queueKey) {
    return { transactions: [], unknown: 'loading' }
  }

  return {
    transactions: read.candidates.flatMap(({ txId, transaction }) =>
      transaction && candidateIds.includes(txId) ? [transaction] : [],
    ),
    unknown: unknownOf(read, candidatesKey),
  }
}

/**
 * The transactions on the first page of the Safe's queue that request, apply or cancel a change on the guard, or set a
 * guard of the Safe, whoever created them. Without a guard the queue is not read.
 */
export const useQueuedGuardTransactions = (
  { chainId, address: safeAddress }: PolicySafe,
  guardAddress: string | undefined,
): QueuedGuardTransactions => {
  const { currentData: queue, isError } = useTransactionsGetTransactionQueueV1Query(
    guardAddress ? { chainId, safeAddress } : skipToken,
    { pollingInterval: POLLING_INTERVAL, skipPollingIfUnfocused: true },
  )
  const [fetchDetails] = useLazyTransactionsGetTransactionByIdV1Query()
  const candidateIds = useMemo(
    () => (guardAddress ? getGuardCallCandidates(queue, guardAddress).map(({ id }) => id) : []),
    [queue, guardAddress],
  )
  const queueKey = `${chainId}:${safeAddress}:${guardAddress}`
  const candidatesKey = candidateIds.join()

  const [read] = useAsync(
    async (): Promise<Read | undefined> => {
      if (!guardAddress) {
        return undefined
      }

      const readCandidate = async (txId: string): Promise<ReadCandidate> => {
        try {
          const details = await fetchDetails({ chainId, id: txId }, true).unwrap()
          return { txId, transaction: toQueuedGuardTransaction({ chainId, guardAddress }, details) }
        } catch (error) {
          logError(Errors._603, error)
          return { txId, isUnread: true }
        }
      }
      return { queueKey, candidatesKey, candidates: await Promise.all(candidateIds.map(readCandidate)) }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `candidateIds` is a new array on every poll
    [chainId, guardAddress, queueKey, candidatesKey, fetchDetails],
    false,
  )

  return useMemo(() => {
    if (!guardAddress) {
      return NOT_ASKED
    }
    if (!queue) {
      return { transactions: [], unknown: isError ? 'failed' : 'loading' }
    }

    return answerOf(read, { queueKey, candidatesKey, candidateIds })
  }, [guardAddress, queue, isError, read, queueKey, candidatesKey, candidateIds])
}
