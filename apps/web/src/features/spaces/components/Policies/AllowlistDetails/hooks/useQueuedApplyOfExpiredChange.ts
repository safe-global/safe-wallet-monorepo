import { useMemo } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import {
  useLazyTransactionsGetTransactionByIdV1Query,
  useTransactionsGetTransactionQueueV1Query,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import useAsync from '@safe-global/utils/hooks/useAsync'
import { Errors, logError } from '@/services/exceptions'
import { POLLING_INTERVAL } from '@/config/constants'
import { changeRootOf } from '../../utils/allowlistCancel'
import type { AllowlistRow } from '../../utils/allowlistStatus'
import { getApplyCandidates, toQueuedApply, type QueuedApply } from '../../utils/queuedApply'

const findQueuedApply = async (
  txIds: string[],
  readApply: (txId: string) => Promise<QueuedApply | undefined>,
): Promise<QueuedApply | undefined> => {
  try {
    for (const txId of txIds) {
      const apply = await readApply(txId)
      if (apply) return apply
    }
  } catch (error) {
    logError(Errors._603, error)
  }
  return undefined
}

/**
 * The apply of an expired change that still sits in the Safe's queue, where nobody can execute it any more. CGW does
 * not report it, so it is read from the first page of the queue; only asked once `isExpired`.
 */
export const useQueuedApplyOfExpiredChange = (policy: AllowlistRow, isExpired: boolean): QueuedApply | undefined => {
  const { chainId, address: safeAddress } = policy.safe
  const guardAddress = policy.enforcement.via === 'guard' ? policy.enforcement.guardAddress : undefined
  const root = changeRootOf(policy)
  const isAsked = isExpired && !!guardAddress && !!root
  const { currentData: queue } = useTransactionsGetTransactionQueueV1Query(
    isAsked ? { chainId, safeAddress } : skipToken,
    { pollingInterval: POLLING_INTERVAL, skipPollingIfUnfocused: true },
  )
  const [fetchDetails] = useLazyTransactionsGetTransactionByIdV1Query()
  const candidateIds = useMemo(
    () => (guardAddress ? getApplyCandidates(queue, guardAddress).map(({ id }) => id) : []),
    [queue, guardAddress],
  )
  const candidatesKey = candidateIds.join()

  const [queuedApply] = useAsync(() => {
    if (!isAsked || !guardAddress || !root) return undefined

    return findQueuedApply(candidateIds, async (id) => {
      const details = await fetchDetails({ chainId, id }, true).unwrap()
      return toQueuedApply({ chainId, guardAddress, root }, details)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `candidateIds` is a new array on every poll
  }, [isAsked, chainId, guardAddress, root, candidatesKey, fetchDetails])

  return isAsked ? queuedApply : undefined
}
