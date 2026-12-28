import { useMemo } from 'react'
import type { RecipientAnalysisResults } from '@safe-global/utils/features/safe-shield/types'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'
import { getTransactionRefusal } from '../utils/recipientAllowlistResults'
import type { GuardPolicyCheck } from './useGuardPolicyChecks'

/** The guard's refusal of a transaction without checked transfers; with transfers, the recipient analysis shows it. */
export const usePolicyRefusal = ({
  verdict,
  transfers,
  isPending,
}: GuardPolicyCheck): AsyncResult<RecipientAnalysisResults> => {
  const hasTransfers = transfers.length > 0
  const refusal = useMemo(
    () => (verdict?.status === 'blocked' && !hasTransfers ? getTransactionRefusal(verdict) : undefined),
    [verdict, hasTransfers],
  )

  return [refusal, undefined, isPending && !hasTransfers]
}
