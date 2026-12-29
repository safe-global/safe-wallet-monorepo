import { useState } from 'react'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useCappedReread } from './useCappedReread'

const MAX_REREADS = 1

/** Reads once more after each new transaction of the open Safe: the RPC node may be a block behind. Never on page load. */
export const useRereadAfterTransaction = (hasRead: boolean, refetch: () => void): void => {
  const { safe, safeAddress } = useSafeInfo()
  const safeId = `${safe.chainId}:${safeAddress}`
  const txHistoryTag = safe.txHistoryTag ?? ''
  const [firstSeen, setFirstSeen] = useState({ safeId, txHistoryTag })

  if (firstSeen.safeId !== safeId) {
    setFirstSeen({ safeId, txHistoryTag })
  }

  const hasNewTransaction = firstSeen.safeId === safeId && firstSeen.txHistoryTag !== txHistoryTag
  useCappedReread(hasRead && hasNewTransaction, `${safeId}:${txHistoryTag}`, refetch, MAX_REREADS)
}
