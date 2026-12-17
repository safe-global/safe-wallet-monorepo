import { useMemo } from 'react'
import type { MetaTransactionData } from '@safe-global/types-kit'
import { FEATURES } from '@safe-global/utils/utils/chains'
import useChainId from '@/hooks/useChainId'
import { useHasFeature } from '@/hooks/useChains'
import { hasPolicyGuardCall } from '../services/policyGuardEncoders'
import { toTransactionCalls } from '../services/transactionCalls'

/** Whether the transaction calls a known policy guard, directly or in a batch; false while the chain has the allowlist off. */
export const useHasPolicyGuardCall = (transaction: MetaTransactionData | undefined): boolean => {
  const chainId = useChainId()
  const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true

  return useMemo(
    () => isAllowlistEnabled && !!transaction && hasPolicyGuardCall(chainId, toTransactionCalls(chainId, transaction)),
    [isAllowlistEnabled, transaction, chainId],
  )
}
