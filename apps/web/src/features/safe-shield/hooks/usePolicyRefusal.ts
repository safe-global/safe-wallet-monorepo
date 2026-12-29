import { useMemo } from 'react'
import type { RecipientAnalysisResults } from '@safe-global/utils/features/safe-shield/types'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'
import { getTransactionRefusal } from '../utils/recipientAllowlistResults'
import type { GuardPolicyCheck } from './useGuardPolicyChecks'

/** The guard's refusal of a transaction without transfers. The recipient check covers transfers; without Safe Pro it stays locked and nothing is shown. */
export const usePolicyRefusal = (
  { verdict, transfers, isPending }: GuardPolicyCheck,
  hasProFeatures: boolean,
): AsyncResult<RecipientAnalysisResults> => {
  const hasTransfers = transfers.length > 0
  const isShown = hasProFeatures && !hasTransfers
  const refusal = useMemo(
    () => (isShown && verdict?.status === 'blocked' ? getTransactionRefusal(verdict) : undefined),
    [isShown, verdict],
  )

  return [refusal, undefined, isPending && !hasTransfers]
}
