import { useMemo } from 'react'
import type { RecipientAnalysisResults } from '@safe-global/utils/features/safe-shield/types'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'
import { addAllowlistResults } from '../utils/recipientAllowlistResults'
import type { GuardPolicyCheck } from './useGuardPolicyChecks'
import { useTransferTokenSymbol } from './useTransferTokenSymbol'

/** The recipient analysis with the allowlist's results; it keeps loading until the guard has checked the transfers. */
export const useRecipientAnalysisWithAllowlist = (
  [analysis, error, isLoading]: AsyncResult<RecipientAnalysisResults>,
  { verdict, transfers, isPending }: GuardPolicyCheck,
): AsyncResult<RecipientAnalysisResults> => {
  const getSymbol = useTransferTokenSymbol(transfers)
  const hasTransfers = transfers.length > 0
  const results = useMemo(
    () => (transfers.length > 0 && verdict ? addAllowlistResults(analysis, transfers, verdict, getSymbol) : analysis),
    [analysis, transfers, verdict, getSymbol],
  )

  return [results, error, isLoading || (hasTransfers && isPending)]
}
