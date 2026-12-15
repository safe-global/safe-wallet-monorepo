import { useEffect, useMemo } from 'react'
import {
  useSafeShieldAnalyzeCounterpartyV1Mutation,
  type CounterpartyAnalysisRequestDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/safe-shield'
import type { TransactionData } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { ContractAnalysisResults } from '@safe-global/utils/features/safe-shield/types'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'
import { useSafeProAccess } from '@/features/spaces/public/hooks/useSafeProAccess'
import { isCustomTxInfo } from '@/utils/transaction-guards'
import type { DrawerTxSource } from '../types'
import { hasOwnSection } from '../utils/summary'

const toAnalysisRequest = (txData: TransactionData): CounterpartyAnalysisRequestDto => ({
  to: txData.to.value,
  value: txData.value ?? '0',
  data: txData.hexData ?? '0x',
  operation: txData.operation,
})

const useContractCall = ({ tx, details }: DrawerTxSource): CounterpartyAnalysisRequestDto | undefined => {
  const txData = hasOwnSection(tx) && isCustomTxInfo(tx.txInfo) ? details?.txData : undefined
  return useMemo(() => (txData ? toAnalysisRequest(txData) : undefined), [txData])
}

/** Call inside the transaction's SafeScope */
export const useDrawerContractVerification = (
  source: DrawerTxSource,
): AsyncResult<ContractAnalysisResults> | undefined => {
  const { chainId, safeAddress } = source
  const call = useContractCall(source)
  const { hasProFeatures, isLoading: isProLoading } = useSafeProAccess()
  const [analyze, { data, error, isUninitialized, isLoading }] = useSafeShieldAnalyzeCounterpartyV1Mutation()
  const canAnalyze = !!call && hasProFeatures
  const analysisError = useMemo(
    () => (error ? new Error('error' in error ? error.error : 'Failed to fetch the contract analysis') : undefined),
    [error],
  )

  useEffect(() => {
    if (!canAnalyze || !call) return
    void analyze({ chainId, safeAddress, counterpartyAnalysisRequestDto: call })
  }, [canAnalyze, call, chainId, safeAddress, analyze])

  if (call && isProLoading) return [undefined, undefined, true]
  if (!canAnalyze) return undefined
  return [data?.contract as ContractAnalysisResults | undefined, analysisError, isUninitialized || isLoading]
}
