import type { PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'
import type { SpendingLimitTokensResult } from './useSpendingLimitTokens'

/** A settled `useSpendingLimitTokens` result: these tokens, nothing loading or failing. */
export const spendingLimitTokensResult = (
  tokens: PolicyTokenInfo[] = [],
  overrides: Partial<SpendingLimitTokensResult> = {},
): SpendingLimitTokensResult => ({
  tokens,
  isLoading: false,
  isError: false,
  refetch: jest.fn(),
  ...overrides,
})
