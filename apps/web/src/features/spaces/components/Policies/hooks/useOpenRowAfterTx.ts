import { useCallback, useEffect, useState } from 'react'
import type { SubmitCallback } from '@safe-global/views/components/tx-flow/types'
import { isPendingPolicy, type Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import { getSafeTxHashFromTxId } from '@/utils/transactions'

/** The row of the transaction: only that row carries its hash, so a stale hash can open no other row. */
export const _findRowOfTransaction = (policies: readonly Policy[], safeTxHash: string): Policy | undefined =>
  policies.find((policy) => isPendingPolicy(policy) && policy.safeTxHash === safeTxHash)

/** A flow's submit: closes the open panel, then opens the row of the flow's transaction once the table lists it. */
export const useOpenRowAfterTx = (
  policies: readonly Policy[],
  { close, open }: { close: () => void; open: (policy: Policy) => void },
): SubmitCallback => {
  const [awaitedSafeTxHash, setAwaitedSafeTxHash] = useState<string>()
  const row = awaitedSafeTxHash ? _findRowOfTransaction(policies, awaitedSafeTxHash) : undefined

  useEffect(() => {
    if (!row) {
      return
    }
    setAwaitedSafeTxHash(undefined)
    open(row)
  }, [row, open])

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
