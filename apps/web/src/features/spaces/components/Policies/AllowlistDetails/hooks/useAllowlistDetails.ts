import { useMemo } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import { useGetSafeOverviewQuery } from '@/store/api/gateway'
import { formatUtcDateTime } from '@safe-global/utils/utils/date'
import useCurrency from '@/hooks/useCurrency'
import { useIsWalletProposerOfSafe } from '../../hooks/useIsWalletProposerOfSafe'
import { usePolicyDetailsBase, type PolicyDetailsBase } from '../../hooks/usePolicyDetailsBase'
import { getAllowlistRowRecipients } from '../../utils/allowlistIslands'
import {
  getPolicyStatus,
  isSamePolicySafe,
  isSpendingLimitPolicy,
  type Policy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import type { Viewer } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/resolveState'
import type { ActiveAllowlistPolicy } from '../../AllowlistDrawer/resolveState'

const ENFORCED_BY = 'Safe policy contract'

export type AllowlistDetailsContent = PolicyDetailsBase & {
  viewer: Viewer
  overview: { enforcedBy: string; lastUpdated?: string }
  /** Counted per spender and token. */
  uncoveredSpendingLimitCount?: number
  /** Only read while a delayed change waits to be applied, or the guard to be removed, where the panel names them. */
  signatures?: { threshold: number; owners: number }
}

export const useAllowlistDetails = (policy: ActiveAllowlistPolicy, policies: Policy[]): AllowlistDetailsContent => {
  const { chainId, address: safeAddress } = policy.safe
  // A change's removed recipients are listed too, so they need names as well.
  const recipients = useMemo(() => getAllowlistRowRecipients(policy.data), [policy.data])
  const base = usePolicyDetailsBase(policy.safe, recipients)
  const isProposer = useIsWalletProposerOfSafe(policy.safe, { skip: base.viewer.isSigner })

  const uncoveredSpendingLimitCount = useMemo(() => {
    if (policy.spendingLimitsCovered) {
      return undefined
    }

    let count = 0
    for (const other of policies) {
      if (!isSpendingLimitPolicy(other) || getPolicyStatus(other) !== 'active') {
        continue
      }
      if (!isSamePolicySafe(other.safe, { chainId, address: safeAddress })) {
        continue
      }
      count += other.data.spenders.reduce(
        (sum, { isActive, allowances }) => (isActive === false ? sum : sum + allowances.length),
        0,
      )
    }
    return count
  }, [policy.spendingLimitsCovered, policies, chainId, safeAddress])

  const currency = useCurrency()
  const isReadingSignatures = !!(policy.scheduledChange || policy.awaitingGuardRemoval)
  const { currentData: safeOverview } = useGetSafeOverviewQuery(
    isReadingSignatures && currency ? { chainId, safeAddress, currency } : skipToken,
  )
  const signatures = safeOverview
    ? { threshold: safeOverview.threshold, owners: safeOverview.owners.length }
    : undefined

  const lastUpdated = policy.updatedAt ? formatUtcDateTime(policy.updatedAt) : undefined

  return {
    ...base,
    viewer: { ...base.viewer, isProposer },
    overview: { enforcedBy: ENFORCED_BY, lastUpdated },
    uncoveredSpendingLimitCount,
    signatures,
  }
}
