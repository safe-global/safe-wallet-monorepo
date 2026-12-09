import { sameAddress } from '@safe-global/utils/utils/addresses'
import type { AllowlistEntry, AllowlistPolicyData } from '@safe-global/views/features/spaces/components/Policies/types'
import { getAllowlistRecipients } from '@safe-global/views/features/spaces/components/Policies/utils/allowlistRecipients'
import { toAllowlistRules } from '../RecipientAllowlistFlow/utils/allowlistEdit'
import { toAllowlistRuleDisplays, type AllowlistRuleDisplay } from '../RecipientAllowlistFlow/utils/allowlistDisplay'

const namedEntries = ({ entries, baseline = [] }: AllowlistPolicyData): AllowlistEntry[] => [...entries, ...baseline]

/** Every recipient a row names: the ones after its change, then the ones the change takes away. */
export const getAllowlistRowRecipients = (data: AllowlistPolicyData): string[] =>
  getAllowlistRecipients({ entries: namedEntries(data) })

/**
 * One island per token with its recipients, the native asset included. On the row of a change, each token and
 * recipient it adds or removes is marked against the rules in force. `names` are keyed by address, in any casing.
 */
export const toAllowlistIslands = (
  data: AllowlistPolicyData,
  names?: Record<string, string>,
): AllowlistRuleDisplay[] => {
  const known = namedEntries(data)
  const toToken = (address: string) => {
    const token = known.find((entry) => sameAddress(entry.token.address, address))?.token
    return { address, symbol: token?.symbol ?? address, logoUri: token?.logoUri ?? undefined }
  }
  const toRecipient = (address: string) => {
    const name = Object.entries(names ?? {}).find(([key]) => sameAddress(key, address))?.[1]
    return { address, name, isInAddressBook: !!name }
  }

  return toAllowlistRuleDisplays(toAllowlistRules(data.entries), data.baseline && toAllowlistRules(data.baseline), {
    toToken,
    toRecipient,
  })
}
