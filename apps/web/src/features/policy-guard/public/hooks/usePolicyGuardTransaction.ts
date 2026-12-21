import { useMemo } from 'react'
import type { MetaTransactionData } from '@safe-global/types-kit'
import { FEATURES } from '@safe-global/utils/utils/chains'
import useChainId from '@/hooks/useChainId'
import { useHasFeature } from '@/hooks/useChains'
import useSafeAddress from '@/hooks/useSafeAddress'
import { hasPolicyGuardCall, isPolicySetupOnly } from '../services/policyGuardEncoders'
import { toTransactionCalls } from '../services/transactionCalls'

/**
 * Whether the transaction of the current Safe calls a known policy guard and does nothing but set the policy up;
 * false while the chain has the allowlist off.
 */
export const useIsPolicySetupTransaction = (transaction: MetaTransactionData | undefined): boolean => {
  const chainId = useChainId()
  const safeAddress = useSafeAddress()
  const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true

  return useMemo(() => {
    if (!isAllowlistEnabled || !transaction) {
      return false
    }
    const calls = toTransactionCalls(chainId, transaction)
    return hasPolicyGuardCall(chainId, calls) && isPolicySetupOnly(chainId, safeAddress, calls)
  }, [isAllowlistEnabled, transaction, chainId, safeAddress])
}
