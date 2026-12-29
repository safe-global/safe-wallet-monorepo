import { useMemo } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import {
  useLazyTransactionsGetTransactionByIdV1Query,
  useTransactionsGetTransactionQueueV1Query,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import useAsync from '@safe-global/utils/hooks/useAsync'
import { Errors, logError } from '@/services/exceptions'
import { POLLING_INTERVAL } from '@/config/constants'
import type { QueueUnknown } from '../../AllowlistDrawer/resolveState'
import { changeRootOf } from '../../utils/allowlistCancel'
import type { AllowlistRow } from '../../utils/allowlistStatus'
import { getApplyCandidates, toQueuedApply, type QueuedApply } from '../../utils/queuedApply'

type Found = { changeKey: string; candidatesKey: string; apply: QueuedApply | 'failed' | undefined }

const findQueuedApply = async (
  txIds: string[],
  readApply: (txId: string) => Promise<QueuedApply | undefined>,
): Promise<Found['apply']> => {
  let isAnyUnread = false
  for (const txId of txIds) {
    const apply = await readApply(txId).catch((error: unknown) => {
      logError(Errors._603, error)
      isAnyUnread = true
      return undefined
    })
    if (apply) {
      return apply
    }
  }
  return isAnyUnread ? 'failed' : undefined
}

const answerOf = (
  found: Found | undefined,
  { changeKey, candidatesKey }: Pick<Found, 'changeKey' | 'candidatesKey'>,
): QueuedApply | QueueUnknown | undefined => {
  if (found?.changeKey !== changeKey) {
    return 'loading'
  }

  // An apply stays while the queue is read again; that other candidates held none says nothing of these.
  return found.candidatesKey === candidatesKey || typeof found.apply === 'object' ? found.apply : 'loading'
}

/** The queued apply of one of the expired changes, from the first page of the Safe's queue; `undefined` once read without one. */
export const useQueuedApplyOfExpiredChange = (
  policy: AllowlistRow,
  expiredChanges: readonly AllowlistRow[],
): QueuedApply | QueueUnknown | undefined => {
  const { chainId, address: safeAddress } = policy.safe
  const guardAddress = policy.enforcement.via === 'guard' ? policy.enforcement.guardAddress : undefined
  const roots = expiredChanges.map(changeRootOf).filter((root) => root !== undefined)
  const isAsked = !!guardAddress && roots.length > 0
  const { currentData: queue, isError } = useTransactionsGetTransactionQueueV1Query(
    isAsked ? { chainId, safeAddress } : skipToken,
    { pollingInterval: POLLING_INTERVAL, skipPollingIfUnfocused: true },
  )
  const [fetchDetails] = useLazyTransactionsGetTransactionByIdV1Query()
  const candidateIds = useMemo(
    () => (guardAddress ? getApplyCandidates(queue, guardAddress).map(({ id }) => id) : []),
    [queue, guardAddress],
  )
  const candidatesKey = candidateIds.join()

  const changeKey = `${chainId}:${safeAddress}:${roots.join()}`

  // The last result stays while the queue is read again, tagged with what it answers for.
  const [found] = useAsync(
    async () => {
      if (!isAsked) {
        return undefined
      }

      const apply = await findQueuedApply(candidateIds, async (id) => {
        const details = await fetchDetails({ chainId, id }, true).unwrap()
        return toQueuedApply({ chainId, guardAddress, roots }, details)
      })
      return { changeKey, candidatesKey, apply }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `candidateIds` and `roots` are new arrays whose keys are listed
    [isAsked, chainId, guardAddress, changeKey, candidatesKey, fetchDetails],
    false,
  )

  if (!isAsked) {
    return undefined
  }
  if (!queue) {
    return isError ? 'failed' : 'loading'
  }

  return answerOf(found, { changeKey, candidatesKey })
}
