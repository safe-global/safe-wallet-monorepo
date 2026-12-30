import { sameAddress } from '@safe-global/utils/utils/addresses'
import type { AddressInfo } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import type { PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'
import { getTokensOutsideAllowlist } from '../../utils/spendingLimitBlocks'

/** What stops working on a Safe once its allowlist is active. */
export type BlockedModules = {
  hasRecovery: boolean
  spendingLimitTokens: PolicyTokenInfo[]
  otherModules: AddressInfo[]
}

export type AllowlistTokens = {
  /** The tokens of the spending limits of the Safe */
  spendingLimitTokens: PolicyTokenInfo[]
  allowedTokens: string[]
  /** On an edit: the tokens of the allowlist in force */
  previousTokens?: string[]
}

/** The spending limit tokens that a setup or an edit blocks. An edit doesn't name those that are blocked already. */
export const getBlockedSpendingLimitTokens = ({
  spendingLimitTokens,
  allowedTokens,
  previousTokens,
}: AllowlistTokens): PolicyTokenInfo[] => {
  if (allowedTokens.length === 0) {
    return []
  }
  const blocked = getTokensOutsideAllowlist(spendingLimitTokens, allowedTokens)
  return previousTokens
    ? blocked.filter(({ address }) => previousTokens.some((previous) => sameAddress(previous, address)))
    : blocked
}

export const hasBlockedModules = ({ hasRecovery, spendingLimitTokens, otherModules }: BlockedModules): boolean =>
  hasRecovery || spendingLimitTokens.length > 0 || otherModules.length > 0
