import type {
  PendingAllowlistPolicy,
  Policy,
  PolicyTokenInfo,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { getSpendingLimitTokens } from '../RecipientAllowlistFlow/utils/spendingLimitTokens'

/** What the review of a queued setup needs to tell which spending limits the allowlist blocks. */
export type QueuedSetup = { spendingLimitTokens: PolicyTokenInfo[]; allowedTokens: string[] }

/** Undefined for any other queued transaction: only a setup blocks modules that worked before. */
export const getQueuedSetup = (
  { operation, safe, data }: PendingAllowlistPolicy,
  policies: Policy[],
): QueuedSetup | undefined =>
  operation === 'create'
    ? {
        spendingLimitTokens: getSpendingLimitTokens(policies, safe),
        allowedTokens: data.entries.map(({ token }) => token.address),
      }
    : undefined
