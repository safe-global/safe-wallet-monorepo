import uniqBy from 'lodash/uniqBy'
import {
  addressIsNotCurrentSafe,
  addressIsNotReserved,
  validatePrefixedAddress,
} from '@safe-global/utils/utils/validation'
import { checksumAddress, parsePrefixedAddress, sameAddress } from '@safe-global/utils/utils/addresses'
import {
  RECIPIENT_DUPLICATE_ERROR,
  RECIPIENT_IS_SAFE_ERROR,
  RECIPIENT_RESERVED_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { AllowlistRule } from '@/features/policy-guard/public/types'
import type { AllowlistFormRecipient, AllowlistToken, RecipientAllowlistFormValues } from '../types'

type HasAddress = { address: string }

const PASTED_ADDRESS = /^(?:[a-z0-9-]+:)?0x[0-9a-f]{40}$/i

const isListed = (items: readonly HasAddress[], address: string): boolean =>
  items.some((item) => sameAddress(item.address, address))

const pickedTokens = ({ entries }: RecipientAllowlistFormValues): AllowlistToken[] =>
  entries.flatMap(({ token }) => (token ? [token] : []))

/** The held tokens among the picked ones come first, in the Safe's order, then the others in card order. */
export const getAllowedTokenAddresses = (
  heldTokens: readonly string[],
  values: RecipientAllowlistFormValues,
): string[] => {
  const tokens = pickedTokens(values)
  return uniqBy(
    [...heldTokens.filter((token) => isListed(tokens, token)), ...tokens.map(({ address }) => address)],
    (address) => address.toLowerCase(),
  )
}

/** The recipients of every card, each address once, as first picked. */
export const getAllRecipients = ({ entries }: RecipientAllowlistFormValues): AllowlistFormRecipient[] =>
  uniqBy(
    entries.flatMap(({ recipients }) => recipients),
    ({ address }) => address.toLowerCase(),
  )

/** Every card has a token and at least one recipient. */
export const isAllowlistComplete = ({ entries }: RecipientAllowlistFormValues): boolean =>
  entries.length > 0 && entries.every(({ token, recipients }) => token !== undefined && recipients.length > 0)

/** One rule per picked token, listing the recipients of its card; a token with no recipient has no rule. */
export const buildAllowlistRules = (
  heldTokens: readonly string[],
  values: RecipientAllowlistFormValues,
): AllowlistRule[] =>
  getAllowedTokenAddresses(heldTokens, values)
    .map((tokenAddress) => ({
      tokenAddress: checksumAddress(tokenAddress),
      recipients: uniqBy(
        values.entries
          .filter(({ token }) => token && sameAddress(token.address, tokenAddress))
          .flatMap(({ recipients }) => recipients.map(({ address }) => checksumAddress(address))),
        (address) => address.toLowerCase(),
      ),
    }))
    .filter(({ recipients }) => recipients.length > 0)

/** Adds the item, or takes it out when one with its address is listed already, whatever the case. */
export const toggleByAddress = <T extends HasAddress>(items: readonly T[], item: T): T[] =>
  isListed(items, item.address) ? items.filter(({ address }) => !sameAddress(address, item.address)) : [...items, item]

export const validateAllowlistRecipient = (
  address: string,
  { safeAddress, existing }: { safeAddress: string; existing: readonly AllowlistFormRecipient[] },
): string | undefined =>
  addressIsNotReserved(RECIPIENT_RESERVED_ERROR)(address) ??
  addressIsNotCurrentSafe(safeAddress, RECIPIENT_IS_SAFE_ERROR)(address) ??
  (isListed(existing, address) ? RECIPIENT_DUPLICATE_ERROR : undefined)

/** A query that reads as an address, checksummed, with why it can't be a recipient; `undefined` for a contact search. */
export const parsePastedRecipient = (
  query: string,
  {
    safeAddress,
    chainShortName,
    existing,
  }: { safeAddress: string; chainShortName?: string; existing: readonly AllowlistFormRecipient[] },
): { address: string; error?: string } | undefined => {
  const value = query.trim()
  if (!PASTED_ADDRESS.test(value)) {
    return undefined
  }

  const { address } = parsePrefixedAddress(value)
  return {
    address,
    error:
      validatePrefixedAddress(chainShortName)(value) ?? validateAllowlistRecipient(address, { safeAddress, existing }),
  }
}
