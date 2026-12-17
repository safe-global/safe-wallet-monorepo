import { useMemo } from 'react'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import type { PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'
import type { SpacePoliciesResult } from '../../hooks/useSpacePolicies'
import { getSpendingLimitTokens } from '../utils/spendingLimitTokens'

export type SpendingLimitTokensResult = {
  tokens: PolicyTokenInfo[]
  /** Until the Space's policies load, `tokens` is empty without meaning the Safe has no spending limit. */
  isLoading: boolean
  isError: boolean
  refetch: () => void
}

/** The tokens of the spending limits, active or queued, of the Safe picked in the flow, from the Space's policies. */
export const useSpendingLimitTokens = ({
  policies,
  isLoading,
  isError,
  refetch,
}: Pick<SpacePoliciesResult, 'policies' | 'isLoading' | 'isError' | 'refetch'>): SpendingLimitTokensResult => {
  const scope = useSafeScope()
  const chainId = scope?.chainId
  const safeAddress = scope?.safeAddress

  const tokens = useMemo(
    () => (chainId && safeAddress ? getSpendingLimitTokens(policies, { chainId, address: safeAddress }) : []),
    [policies, chainId, safeAddress],
  )

  return { tokens, isLoading, isError, refetch }
}
