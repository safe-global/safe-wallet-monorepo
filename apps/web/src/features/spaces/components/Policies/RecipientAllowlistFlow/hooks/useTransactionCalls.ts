import { useMemo } from 'react'
import type { MetaTransactionData, SafeTransaction } from '@safe-global/types-kit'
import useChainId from '@/hooks/useChainId'
import { toTransactionCalls } from '../utils/transactionCalls'

/** The calls of a Safe transaction on the current chain; undefined until both are known. */
export const useTransactionCalls = (safeTx: SafeTransaction | undefined): MetaTransactionData[] | undefined => {
  const chainId = useChainId()

  return useMemo(() => {
    if (!safeTx || !chainId) return undefined
    const { to, value, data, operation } = safeTx.data
    return toTransactionCalls(chainId, { to, value, data, operation })
  }, [safeTx, chainId])
}
