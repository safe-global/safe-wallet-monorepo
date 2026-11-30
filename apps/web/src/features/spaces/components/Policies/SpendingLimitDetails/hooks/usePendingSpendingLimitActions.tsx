import type { Viewer } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/resolveState'
import type {
  PendingSpendingLimitPolicy,
  QueuedSpendingLimitPolicy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { usePendingTransactionLinks, type PendingTransactionLinks } from '../../hooks/usePendingTransactionLinks'

export type PendingSpendingLimitActions = Omit<PendingTransactionLinks, 'confirmationsSubmitted' | 'txSummary'> & {
  policy: QueuedSpendingLimitPolicy
}

export const usePendingSpendingLimitActions = (
  policy: PendingSpendingLimitPolicy,
  viewer: Viewer,
  isUnlisted = false,
): PendingSpendingLimitActions => {
  const { confirmationsSubmitted, ...links } = usePendingTransactionLinks(policy, viewer, isUnlisted)

  return {
    ...links,
    policy: {
      ...policy,
      status: 'pending',
      confirmationsSubmitted: confirmationsSubmitted ?? policy.confirmationsSubmitted,
    },
  }
}
