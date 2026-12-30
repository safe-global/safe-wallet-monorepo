import uniqBy from 'lodash/uniqBy'
import { toBeHex } from 'ethers'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import type { AllowlistRule } from '@/features/policy-guard/public/types'
import { MAX_RECIPIENTS_PER_TOKEN } from '@/features/policy-guard/public/services/allowlistLimits'
import { getAllowlistSizeError, type AllowlistChangeInput } from '../ReviewStep/buildAllowlistSetup'
import type { AllowlistTokenEntry } from '../types'
import { buildAllowlistRules } from './allowlistForm'

export type AllowlistCapacity = {
  /** Why the picked tokens and recipients are too many; `undefined` while they fit. */
  error?: string
  canAddToken: boolean
  /** The cards that take no further recipient. */
  fullEntryIds: string[]
}

export type AllowlistCapacityContext = Omit<AllowlistChangeInput, 'rules'>

export const UNLIMITED_CAPACITY: AllowlistCapacity = { canAddToken: true, fullEntryIds: [] }

const placeholderAddress = (index: number): string => toBeHex(index + 1, 20)
const NEXT_RECIPIENT = placeholderAddress(0)

const hasToken = ({ token }: AllowlistTokenEntry, tokenAddress: string): boolean =>
  token !== undefined && sameAddress(token.address, tokenAddress)

const hasRecipient = ({ recipients }: AllowlistTokenEntry, recipient: string): boolean =>
  recipients.some(({ address }) => sameAddress(address, recipient))

/** The rules once every card is complete, with one more recipient in the cards that grow. */
const planRules = (
  entries: AllowlistTokenEntry[],
  isGrowing: (entry: AllowlistTokenEntry) => boolean,
): { rules: AllowlistRule[]; nextToken: AllowlistRule } => {
  const placeholders = Array.from({ length: entries.length + 1 }, (_, index) => placeholderAddress(index))
  const isNativePicked = entries.some((entry) => hasToken(entry, ZERO_ADDRESS))
  // ETH first, since one ETH recipient takes the least room
  const spareTokens = isNativePicked ? placeholders : [ZERO_ADDRESS, ...placeholders]
  const withoutToken = entries.filter(({ token }) => !token)

  return {
    rules: entries.map((entry) => ({
      tokenAddress: entry.token?.address ?? spareTokens[withoutToken.indexOf(entry)],
      recipients: [
        ...entry.recipients.map(({ address }) => address),
        ...(isGrowing(entry) || entry.recipients.length === 0 ? [NEXT_RECIPIENT] : []),
      ],
    })),
    nextToken: { tokenAddress: spareTokens[withoutToken.length], recipients: [NEXT_RECIPIENT] },
  }
}

/** What still fits into the allowlist, by the checks of the review. */
export const getAllowlistCapacity = (
  entries: AllowlistTokenEntry[],
  context: AllowlistCapacityContext,
): AllowlistCapacity => {
  const fits = (rules: AllowlistRule[]) => getAllowlistSizeError({ ...context, rules }) === undefined

  const grown = planRules(entries, () => true)
  if (fits([...grown.rules, grown.nextToken])) {
    return UNLIMITED_CAPACITY
  }

  const rulesInForce = context.edit?.rulesInForce ?? []
  const inForceFor = (entry: AllowlistTokenEntry): string[] =>
    rulesInForce.filter(({ tokenAddress }) => hasToken(entry, tokenAddress)).flatMap(({ recipients }) => recipients)

  // Putting back what an edit took out makes the change smaller, so it is never blocked
  const canRestoreRecipient = (entry: AllowlistTokenEntry) =>
    inForceFor(entry).some((recipient) => !hasRecipient(entry, recipient))
  const canRestoreToken = rulesInForce.some(
    ({ tokenAddress }) => !entries.some((entry) => hasToken(entry, tokenAddress)),
  )

  // One more recipient takes the same room in every card of a kind, so one check per kind is enough
  const cardKind = (entry: AllowlistTokenEntry): string => {
    const inForce = inForceFor(entry)
    const isGrownAlready = entry.recipients.some(({ address }) => !inForce.some((known) => sameAddress(known, address)))
    const isEmpty = entry.recipients.length === 0
    const isTokenFull = entry.recipients.length >= MAX_RECIPIENTS_PER_TOKEN
    return [!!entry.token, hasToken(entry, ZERO_ADDRESS), isEmpty, isGrownAlready, isTokenFull].join()
  }
  const fullKinds = uniqBy(entries, cardKind)
    .filter((entry) => !fits(planRules(entries, (other) => other === entry).rules))
    .map(cardKind)

  const current = planRules(entries, () => false)
  return {
    error: getAllowlistSizeError({ ...context, rules: buildAllowlistRules([], { entries }) }),
    canAddToken: canRestoreToken || fits([...current.rules, current.nextToken]),
    fullEntryIds: entries
      .filter((entry) => fullKinds.includes(cardKind(entry)) && !canRestoreRecipient(entry))
      .map(({ id }) => id),
  }
}
