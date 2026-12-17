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
  for (const txId of txIds) {
    const apply = await readApply(txId).catch((error: unknown) => {
      logError(Errors._603, error)
      return undefined
    })
    if (apply) {
      return apply
    }
  }
  return undefined
}

/** The queued apply of an expired change, which CGW does not report: read from the first page of the Safe's queue. */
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

  const changeKey = `${chainId}:${safeAddress}:${root}`

  // The last result stays while the queue is read again, tagged so that it never answers for another change.
  const [found] = useAsync(
    async () => {
      if (!isAsked || !guardAddress || !root) {
        return undefined
      }

      const apply = await findQueuedApply(candidateIds, async (id) => {
        const details = await fetchDetails({ chainId, id }, true).unwrap()
        return toQueuedApply({ chainId, guardAddress, root }, details)
      })
      return { changeKey, apply }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `candidateIds` is a new array on every poll
    [isAsked, chainId, guardAddress, changeKey, candidatesKey, fetchDetails],
    false,
  )

  return isAsked && found?.changeKey === changeKey ? found.apply : undefined
}
