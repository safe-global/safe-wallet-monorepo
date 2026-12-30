import type { PendingAllowlistPolicy, Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import type { AllowlistTokens } from '../RecipientAllowlistFlow/utils/blockedModules'
import { getSpendingLimitTokens } from '../RecipientAllowlistFlow/utils/spendingLimitTokens'
import { isCancelRow } from './allowlistCancel'

/** What the review of a queued setup or edit needs to tell what it blocks. Undefined for a removal or a cancel. */
export const getQueuedAllowlistTokens = (
  policy: PendingAllowlistPolicy,
  policies: Policy[],
): AllowlistTokens | undefined => {
  const { operation, safe, data } = policy
  if (operation === 'remove' || isCancelRow(policy)) {
    return undefined
  }
  return {
    spendingLimitTokens: getSpendingLimitTokens(policies, safe),
    allowedTokens: data.entries.map(({ token }) => token.address),
    previousTokens: operation === 'update' ? (data.baseline ?? []).map(({ token }) => token.address) : undefined,
  }
}
