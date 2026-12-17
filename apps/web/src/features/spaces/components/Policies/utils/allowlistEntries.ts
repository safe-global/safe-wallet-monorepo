import { sameAddress } from '@safe-global/utils/utils/addresses'
import type { AllowlistEntry, PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'

/** The entry of `token`, matched by address; a token without one gets an empty entry, appended to `entries`. */
export const entryFor = (entries: AllowlistEntry[], token: PolicyTokenInfo): AllowlistEntry => {
  const existing = entries.find((entry) => sameAddress(entry.token.address, token.address))
  if (existing) {
    return existing
  }
  const entry: AllowlistEntry = { token, recipients: [] }
  entries.push(entry)
  return entry
}
