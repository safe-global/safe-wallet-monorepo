import { useCallback, useEffect, useState } from 'react'
import type { SubmitCallback } from '@safe-global/views/components/tx-flow/types'
import { isPendingPolicy, type Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import { getSafeTxHashFromTxId } from '@/utils/transactions'

/** The row of the transaction: only that row carries its hash, so a stale hash can open no other row. */
export const _findRowOfTransaction = (policies: readonly Policy[], safeTxHash: string): Policy | undefined =>
  policies.find((policy) => isPendingPolicy(policy) && policy.safeTxHash === safeTxHash)

/** A flow's submit closes the panel, then the listed row of its transaction opens unless another panel opened first. */
export const useOpenRowAfterTx = (
  policies: readonly Policy[],
  { isOpen, close, open }: { isOpen: boolean; close: () => void; open: (policy: Policy) => void },
): SubmitCallback => {
  const [awaitedSafeTxHash, setAwaitedSafeTxHash] = useState<string>()
  const row = awaitedSafeTxHash ? _findRowOfTransaction(policies, awaitedSafeTxHash) : undefined
  const isAwaiting = awaitedSafeTxHash !== undefined

  useEffect(() => {
    if (!isAwaiting || (!isOpen && !row)) {
      return
    }
    setAwaitedSafeTxHash(undefined)
    if (!isOpen && row) {
      open(row)
    }
  }, [isAwaiting, isOpen, row, open])

  return useCallback<SubmitCallback>(
    ({ txId } = {}) => {
      const safeTxHash = txId ? getSafeTxHashFromTxId(txId) : undefined
      if (!safeTxHash) {
        return
      }
      close()
      setAwaitedSafeTxHash(safeTxHash)
    },
    [close],
  )
}
