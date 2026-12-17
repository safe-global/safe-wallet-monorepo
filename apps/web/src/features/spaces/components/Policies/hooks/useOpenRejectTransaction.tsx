import { useCallback, useContext } from 'react'
import { TxModalContext } from '@/components/tx-flow'
import { ReplaceTxFlow } from '@/components/tx-flow/flows/ReplaceTxFlow'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import type { PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'

export type RejectableTransaction = {
  nonce: number
  safeTxHash: string
  /** Only the proposer is offered to delete the transaction from the queue. */
  proposer?: string
}

/** Opens the single Safe's reject flow for a queued transaction: delete it, reject it on chain or replace it. */
export const useOpenRejectTransaction = (
  { chainId, address: safeAddress }: PolicySafe,
  transaction: RejectableTransaction | undefined,
): (() => void) | undefined => {
  const { setTxFlow } = useContext(TxModalContext)
  const { nonce, safeTxHash, proposer } = transaction ?? {}

  const open = useCallback(() => {
    if (nonce === undefined) {
      return
    }
    setTxFlow(
      <SafeScopeProvider initial={{ chainId, safeAddress }}>
        <ReplaceTxFlow txNonce={nonce} safeTxHash={safeTxHash} proposer={proposer} />
      </SafeScopeProvider>,
      undefined,
      false,
    )
  }, [setTxFlow, chainId, safeAddress, nonce, safeTxHash, proposer])

  return transaction ? open : undefined
}
