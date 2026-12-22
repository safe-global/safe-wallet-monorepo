import { useMemo } from 'react'
import type { RecipientAnalysisResults } from '@safe-global/utils/features/safe-shield/types'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'
import { addAllowlistResults } from '../utils/recipientAllowlistResults'
import type { GuardPolicyCheck } from './useGuardPolicyChecks'

/** The recipient analysis with the allowlist's results; it keeps loading until the guard has checked the transfers. */
export const useRecipientAnalysisWithAllowlist = (
  [analysis, error, isLoading]: AsyncResult<RecipientAnalysisResults>,
  guardCheck: GuardPolicyCheck | undefined,
): AsyncResult<RecipientAnalysisResults> => {
  const { verdict, transfers, isPending } = guardCheck ?? {}
  const hasTransfers = !!transfers?.length
  const results = useMemo(
    () => (transfers?.length && verdict ? addAllowlistResults(analysis, transfers, verdict) : analysis),
    [analysis, transfers, verdict],
  )

  return [results, error, isLoading || (hasTransfers && !!isPending)]
}
