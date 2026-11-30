import uniqBy from 'lodash/uniqBy'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import type { AllowlistEntry, AllowlistItemChange } from '@safe-global/views/features/spaces/components/Policies/types'
import { getAllowlistPairKeys } from '@/features/policy-guard/public/services/allowlistPairs'
import { createAllowlistEntry, type AllowlistRule, type RecipientAllowlistFormValues } from '../types'

export type ListChange = AllowlistItemChange

export const toAllowlistRules = (entries: AllowlistEntry[]): AllowlistRule[] =>
  entries.map(({ token, recipients }) => ({
    tokenAddress: token.address,
    recipients: recipients.map(({ account }) => account),
  }))

/** One card per live token, holding that token's own recipients. */
export const toAllowlistEditValues = (entries: AllowlistEntry[]): RecipientAllowlistFormValues => ({
  entries: entries.map(({ token, recipients }) =>
    createAllowlistEntry(
      {
        address: token.address,
        symbol: token.symbol || shortenAddress(token.address),
        logoUri: token.logoUri ?? undefined,
      },
      uniqBy(
        recipients.map(({ account }) => account),
        (address) => address.toLowerCase(),
      ).map((address) => ({ address: checksumAddress(address) })),
    ),
  ),
})

export const getLiveRecipients = (baseline: AllowlistRule[]): string[] =>
  uniqBy(
    baseline.flatMap((rule) => rule.recipients),
    (address) => address.toLowerCase(),
  )

/** Whether the token-recipient pairs differ, ignoring case. */
export const hasAllowlistChanges = (baseline: AllowlistRule[], desired: AllowlistRule[]): boolean => {
  const before = getAllowlistPairKeys(baseline)
  const after = getAllowlistPairKeys(desired)

  return before.size !== after.size || [...after].some((key) => !before.has(key))
}

export const markAllowlistChanges = <T>(
  current: T[],
  previous: T[],
  keyOf: (item: T) => string,
): (T & { change?: ListChange })[] => {
  const previousKeys = new Set(previous.map(keyOf))
  const currentKeys = new Set(current.map(keyOf))

  return [
    ...current.map((item) =>
      previousKeys.has(keyOf(item)) ? (item as T & { change?: ListChange }) : { ...item, change: 'added' as const },
    ),
    ...previous
      .filter((item) => !currentKeys.has(keyOf(item)))
      .map((item) => ({ ...item, change: 'removed' as const })),
  ]
}
