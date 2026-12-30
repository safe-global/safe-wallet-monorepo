import { sameAddress } from '@safe-global/utils/utils/addresses'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { getAllowlistAccountLabel } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { SafeAccountOption } from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/types'
import { chainLabel } from '../../SafeAccountSelector/utils'
import { spenderDisplayName } from '../../SpendingLimitFlow/Summary/describePolicy'
import { findTokenOption, tokenOptionLabel, type TokenOption } from '@/utils/tokenOptions'
import type { AllowlistRule } from '@/features/policy-guard/public/types'
import type { AllowlistToken, RecipientAllowlistFormValues } from '../types'
import { getAllRecipients } from './allowlistForm'
import { markAllowlistChanges, type ListChange } from './allowlistEdit'

export type AllowlistRecipientDisplay = { address: string; name?: string; isInAddressBook: boolean }

type Changed<T> = T & { change?: ListChange }

/** A token and the recipients it can be sent to; in an edit, marked by what the edit adds or removes. */
export type AllowlistRuleDisplay = {
  token: Changed<AllowlistToken>
  recipients: Changed<AllowlistRecipientDisplay>[]
}

type RuleDisplayResolvers = {
  toToken: (address: string) => AllowlistToken
  toRecipient: (address: string) => AllowlistRecipientDisplay
}

export const getAllowlistSafeLabel = (safe: SafeAccountOption): string =>
  getAllowlistAccountLabel(spenderDisplayName(safe), chainLabel(safe))

/** `known` names tokens missing from `options`, such as a live token the Safe no longer holds. */
export const toAllowlistTokens = (
  addresses: readonly string[],
  options: readonly TokenOption[],
  known: readonly AllowlistToken[] = [],
): AllowlistToken[] =>
  addresses.map((address) => {
    const option = findTokenOption(options, address)
    if (option) {
      return { address, symbol: tokenOptionLabel(option), logoUri: option.logoUri }
    }
    const knownToken = known.find((token) => sameAddress(token.address, address))
    return { address, symbol: knownToken?.symbol ?? shortenAddress(address), logoUri: knownToken?.logoUri }
  })

/** `resolveName` returns the address-book name under the user's source setting, or `''`. */
export const toAllowlistRecipients = (
  values: RecipientAllowlistFormValues,
  resolveName: (address: string) => string,
): AllowlistRecipientDisplay[] =>
  getAllRecipients(values).map(({ address, name, fromAddressBook }) => {
    const bookName = resolveName(address)
    return { address, name: name || bookName || undefined, isInAddressBook: Boolean(fromAddressBook || bookName) }
  })

const byAddress = ({ address }: { address: string }): string => address.toLowerCase()

/**
 * One entry per token. With `baseline`, the rules in force, each token-recipient pair the edit adds or removes is
 * marked, and a token the edit removes follows the kept ones with every recipient it had.
 */
export const toAllowlistRuleDisplays = (
  rules: readonly AllowlistRule[],
  baseline: readonly AllowlistRule[] | undefined,
  { toToken, toRecipient }: RuleDisplayResolvers,
): AllowlistRuleDisplay[] => {
  const findLive = (tokenAddress: string) => baseline?.find((rule) => sameAddress(rule.tokenAddress, tokenAddress))

  const current = rules.map(({ tokenAddress, recipients }): AllowlistRuleDisplay => {
    const shown = recipients.map(toRecipient)
    if (!baseline) {
      return { token: toToken(tokenAddress), recipients: shown }
    }

    const live = findLive(tokenAddress)
    return {
      token: live ? toToken(tokenAddress) : { ...toToken(tokenAddress), change: 'added' },
      recipients: markAllowlistChanges(shown, (live?.recipients ?? []).map(toRecipient), byAddress),
    }
  })

  const removed = (baseline ?? [])
    .filter((live) => !rules.some((rule) => sameAddress(rule.tokenAddress, live.tokenAddress)))
    .map(
      (live): AllowlistRuleDisplay => ({
        token: { ...toToken(live.tokenAddress), change: 'removed' },
        recipients: live.recipients.map((address) => ({ ...toRecipient(address), change: 'removed' })),
      }),
    )

  return [...current, ...removed]
}
