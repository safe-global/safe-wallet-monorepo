import { useMemo } from 'react'
import type { MetaTransactionData } from '@safe-global/types-kit'
import { toTransactionCalls } from '@/features/policy-guard/public/services/transactionCalls'
import useChainId from '@/hooks/useChainId'

/** The calls of a transaction on the current chain; undefined until both are known. */
export const useTransactionCalls = (
  transaction: MetaTransactionData | undefined,
): MetaTransactionData[] | undefined => {
  const chainId = useChainId()

  return useMemo(() => {
    if (!transaction || !chainId) {
      return undefined
    }
    const { to, value, data, operation } = transaction
    return toTransactionCalls(chainId, { to, value, data, operation })
  }, [transaction, chainId])
}
