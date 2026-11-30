import { useMemo } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import { useTransactionsGetTransactionByIdV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { isRequestedRootMismatch } from '@/features/policy-guard/public/services/policyGuardEncoders'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import type { PendingAllowlistPolicy } from '@safe-global/views/features/spaces/components/Policies/types'
import { toTransactionCalls } from '../../RecipientAllowlistFlow/utils/transactionCalls'
import { getPendingTxId } from '../../utils/mapPendingPolicies'

/** Whether the rules CGW serves for a queued request hash to none of the roots its transaction requests. */
export const useIsRequestRootMismatch = (
  policy: Pick<PendingAllowlistPolicy, 'safe' | 'safeTxHash' | 'step'>,
  configurations: PolicyConfiguration[] | undefined,
): boolean => {
  const { chainId } = policy.safe
  const isRequest = policy.step === 'request' && !!configurations
  const { currentData } = useTransactionsGetTransactionByIdV1Query(
    isRequest ? { chainId, id: getPendingTxId(policy) } : skipToken,
  )
  const txData = currentData?.txData

  return useMemo(() => {
    if (!isRequest || !configurations || !txData) return false

    const calls = toTransactionCalls(chainId, {
      to: txData.to.value,
      value: txData.value ?? '0',
      data: txData.hexData ?? '0x',
      operation: txData.operation,
    })
    return isRequestedRootMismatch(chainId, calls, [configurations])
  }, [isRequest, configurations, txData, chainId])
}
