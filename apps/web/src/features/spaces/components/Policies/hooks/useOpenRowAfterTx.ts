import { useCallback, useEffect, useState } from 'react'
import type { SubmitCallback } from '@safe-global/views/components/tx-flow/types'
import { isPendingPolicy, type Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import { getSafeTxHashFromTxId } from '@/utils/transactions'

/** The row of the transaction: only that row carries its hash, so a stale hash can open no other row. */
export const findRowOfTransaction = (policies: readonly Policy[], safeTxHash: string): Policy | undefined =>
  policies.find((policy) => isPendingPolicy(policy) && policy.safeTxHash === safeTxHash)

/**
 * The submit of a flow started on this page: the open panel closes, and the row of the flow's transaction opens once
 * the table lists it. A transaction that never gets a row leaves the table with no panel.
 */
export const useOpenRowAfterTx = (
  policies: readonly Policy[],
  { close, open }: { close: () => void; open: (policy: Policy) => void },
): SubmitCallback => {
  const [awaitedSafeTxHash, setAwaitedSafeTxHash] = useState<string>()
  const row = awaitedSafeTxHash ? findRowOfTransaction(policies, awaitedSafeTxHash) : undefined

  useEffect(() => {
    if (!row) return
    setAwaitedSafeTxHash(undefined)
    open(row)
  }, [row, open])

  return useCallback<SubmitCallback>(
    ({ txId } = {}) => {
      const safeTxHash = txId ? getSafeTxHashFromTxId(txId) : undefined
      if (!safeTxHash) return
      close()
      setAwaitedSafeTxHash(safeTxHash)
    },
    [close],
  )
}
