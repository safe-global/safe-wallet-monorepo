import { useMemo } from 'react'
import type { MetaTransactionData } from '@safe-global/types-kit'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { useHasPolicyGuardCall } from '@/features/policy-guard/public/hooks/useHasPolicyGuardCall'
import { isPolicySetupOnly } from '@/features/policy-guard/public/services/policyGuardEncoders'
import { toMetaTransactionData, toTransactionCalls } from '@/features/policy-guard/public/services/transactionCalls'
import useChainId from '@/hooks/useChainId'

/**
 * The transaction, when it calls a known policy guard of the scope's chain and does nothing but set the policy up;
 * undefined otherwise and until the details load
 */
export const usePolicyGuardTransaction = (details?: TransactionDetails): MetaTransactionData | undefined => {
  const chainId = useChainId()
  const txData = details?.txData
  const safeAddress = details?.safeAddress
  const transaction = useMemo(() => (txData ? toMetaTransactionData(txData) : undefined), [txData])
  const hasGuardCall = useHasPolicyGuardCall(transaction)
  const isSetupOnly = useMemo(
    () =>
      !!transaction &&
      !!safeAddress &&
      isPolicySetupOnly(chainId, safeAddress, toTransactionCalls(chainId, transaction)),
    [chainId, safeAddress, transaction],
  )

  return hasGuardCall && isSetupOnly ? transaction : undefined
}
