import { sameAddress } from '@safe-global/utils/utils/addresses'
import type { AddressInfo } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import type { PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'

/** What stops working on a Safe once its allowlist is active. */
export type BlockedModules = {
  hasRecovery: boolean
  spendingLimitTokens: PolicyTokenInfo[]
  otherModules: AddressInfo[]
}

/** A spending limit only sends its own token, so it works as long as the allowlist holds that token. */
export const getBlockedSpendingLimitTokens = (
  spendingLimitTokens: PolicyTokenInfo[],
  allowedTokens: string[],
): PolicyTokenInfo[] =>
  allowedTokens.length > 0
    ? spendingLimitTokens.filter(({ address }) => !allowedTokens.some((allowed) => sameAddress(allowed, address)))
    : []

export const hasBlockedModules = ({ hasRecovery, spendingLimitTokens, otherModules }: BlockedModules): boolean =>
  hasRecovery || spendingLimitTokens.length > 0 || otherModules.length > 0
