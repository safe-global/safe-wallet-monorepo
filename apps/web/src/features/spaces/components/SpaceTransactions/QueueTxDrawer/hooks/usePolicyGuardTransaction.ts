import { useMemo } from 'react'
import type { MetaTransactionData } from '@safe-global/types-kit'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { useHasPolicyGuardCall } from '@/features/policy-guard/public/hooks/useHasPolicyGuardCall'
import { toMetaTransactionData } from '@/features/policy-guard/public/services/transactionCalls'

/** The transaction, when it calls a known policy guard of the scope's chain; undefined otherwise and until the details load */
export const usePolicyGuardTransaction = (details?: TransactionDetails): MetaTransactionData | undefined => {
  const txData = details?.txData
  const transaction = useMemo(() => (txData ? toMetaTransactionData(txData) : undefined), [txData])
  return useHasPolicyGuardCall(transaction) ? transaction : undefined
}
