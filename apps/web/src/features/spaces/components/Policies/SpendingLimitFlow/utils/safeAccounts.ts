import { flattenSafeAccounts, groupSafeAccounts } from '../../SafeAccountSelector/utils'
import type {
  SafeAccountEntry,
  SafeAccountIneligibility,
} from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/types'
import { isSamePolicySafe, type PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'

/** Disables, rather than drops, every per-chain entry off `chainIds`; a reason the entry already has is kept. */
export const markSafeAccountsOffChains = (
  entries: readonly SafeAccountEntry[],
  chainIds: ReadonlySet<string>,
  reason: SafeAccountIneligibility,
): SafeAccountEntry[] =>
  groupSafeAccounts(
    flattenSafeAccounts([...entries]).map((option) =>
      chainIds.has(option.chainId) || option.ineligibleReason ? option : { ...option, ineligibleReason: reason },
    ),
  )

/** Disables every per-chain entry of a Safe in `safes`; a reason the entry already has is kept. */
export const markSafeAccountsOf = (
  entries: readonly SafeAccountEntry[],
  safes: readonly PolicySafe[],
  reason: SafeAccountIneligibility,
): SafeAccountEntry[] =>
  groupSafeAccounts(
    flattenSafeAccounts([...entries]).map((option) =>
      option.ineligibleReason ||
      !safes.some((safe) => isSamePolicySafe(safe, { chainId: option.chainId, address: option.address }))
        ? option
        : { ...option, ineligibleReason: reason },
    ),
  )
