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

const ANALYSIS_ERROR = new Error('Failed to fetch the contract analysis')

const toAnalysisRequest = (txData: TransactionData): CounterpartyAnalysisRequestDto => ({
  to: txData.to.value,
  value: txData.value ?? '0',
  data: txData.hexData ?? '0x',
  operation: txData.operation,
})

/** The call a contract-call section shows, as Safe Shield takes it; undefined for other types or before the details load */
const useContractCall = ({ tx, details }: DrawerTxSource): CounterpartyAnalysisRequestDto | undefined => {
  const txData = hasOwnSection(tx) && isCustomTxInfo(tx.txInfo) ? details?.txData : undefined
  return useMemo(() => (txData ? toAnalysisRequest(txData) : undefined), [txData])
}

/**
 * Safe Shield's contract analysis of a contract call, the one the Safe-level review shows; undefined when it does not
 * run: other types, or no Pro access. Call inside the transaction's SafeScope.
 */
export const useDrawerContractVerification = (
  source: DrawerTxSource,
): AsyncResult<ContractAnalysisResults> | undefined => {
  const { chainId, safeAddress } = source
  const call = useContractCall(source)
  const { hasProFeatures, isLoading: isProLoading } = useSafeProAccess()
  const [analyze, { data, error, isUninitialized, isLoading }] = useSafeShieldAnalyzeCounterpartyV1Mutation()
  const canAnalyze = !!call && hasProFeatures

  useEffect(() => {
    if (!canAnalyze || !call) return
    void analyze({ chainId, safeAddress, counterpartyAnalysisRequestDto: call })
  }, [canAnalyze, call, chainId, safeAddress, analyze])

  if (call && isProLoading) return [undefined, undefined, true]
  if (!canAnalyze) return undefined
  return [
    data?.contract as ContractAnalysisResults | undefined,
    error ? ANALYSIS_ERROR : undefined,
    isUninitialized || isLoading,
  ]
}
