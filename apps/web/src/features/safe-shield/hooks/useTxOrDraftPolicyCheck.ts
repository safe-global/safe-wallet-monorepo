import { useMemo } from 'react'
import type { SafeTransaction } from '@safe-global/types-kit'
import type { DraftTx } from '../public/hooks/useSafeShield'
import { toGuardedTransfers } from '../utils/toGuardedTransaction'
import { useGuardPolicyChecks, type GuardPolicyCheck } from './useGuardPolicyChecks'

/** The answer for a draft that the guard can't be asked about, because it is not built. */
const getUnbuiltDraftCheck = (draftTx: DraftTx | undefined, hasProFeatures: boolean): GuardPolicyCheck | undefined => {
  if (draftTx?.status === 'pending') {
    return { transfers: [], isPending: true }
  }
  if (draftTx?.status === 'failed') {
    const transfers = hasProFeatures ? draftTx.calls.flatMap(toGuardedTransfers) : []
    return { verdict: { status: 'failed' }, transfers, isPending: false }
  }
}

/** Checks the transaction with the policy guard, or the draft while the transaction does not exist yet. */
export const useTxOrDraftPolicyCheck = (
  safeTx: SafeTransaction | undefined,
  draftTx: DraftTx | undefined,
  hasProFeatures: boolean,
): GuardPolicyCheck => {
  const draft = safeTx ? undefined : draftTx
  const builtDraft = draft?.status === 'built' ? draft : undefined
  const guardCheck = useGuardPolicyChecks(safeTx ?? builtDraft?.safeTx, hasProFeatures, builtDraft?.guardAddress)
  const unbuiltDraftCheck = useMemo(() => getUnbuiltDraftCheck(draft, hasProFeatures), [draft, hasProFeatures])

  return unbuiltDraftCheck ?? guardCheck
}
