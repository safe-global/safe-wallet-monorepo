import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { NATIVE_TRANSFER_SELECTOR } from '@safe-global/utils/features/policy-guard/constants'
import type { PendingPolicyConfigurationDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type {
  AllowlistEntry,
  AllowlistPolicyData,
  AllowlistRecipient,
  PolicyTokenInfo,
} from '@safe-global/views/features/spaces/components/Policies/types'
import {
  decodeErc20TransferPolicyData,
  ERC20_TRANSFER_SELECTOR,
} from '@/features/policy-guard/public/services/allowlistConfigurations'
import { toPolicyToken } from './toPolicyToken'

/** The live allowlist as it will be once the request applies, with the live entries as its baseline. */
export const applyAllowlistRequest = (
  live: AllowlistPolicyData,
  configurations: readonly PendingPolicyConfigurationDto[],
  nativeToken: PolicyTokenInfo,
): AllowlistPolicyData => {
  let entries: AllowlistEntry[] = live.entries.map(({ token, recipients }) => ({ token, recipients: [...recipients] }))

  const entryFor = (token: PolicyTokenInfo): AllowlistEntry => {
    const existing = entries.find((entry) => sameAddress(entry.token.address, token.address))
    if (existing) return existing
    const entry = { token, recipients: [] }
    entries.push(entry)
    return entry
  }
  const allow = (token: PolicyTokenInfo, recipients: AllowlistRecipient[]) => {
    const entry = entryFor(token)
    for (const recipient of recipients) {
      const index = entry.recipients.findIndex(({ account }) => sameAddress(account, recipient.account))
      if (index === -1) entry.recipients.push(recipient)
      else entry.recipients[index] = recipient
    }
  }
  const revoke = (tokenAddress: string, accounts: string[]) => {
    const entry = entries.find(({ token }) => sameAddress(token.address, tokenAddress))
    if (!entry) return
    entry.recipients = entry.recipients.filter(
      ({ account }) => !accounts.some((revoked) => sameAddress(revoked, account)),
    )
  }

  for (const { target, selector, policy, data, tokenMetadata } of configurations) {
    const isUnbind = sameAddress(policy, ZERO_ADDRESS)
    if (selector.toLowerCase() === ERC20_TRANSFER_SELECTOR) {
      if (isUnbind) {
        entries = entries.filter(({ token }) => !sameAddress(token.address, target))
        continue
      }
      const { recipients, revoked } = decodeErc20TransferPolicyData(data)
      if (recipients.length > 0) allow(toPolicyToken(target, tokenMetadata), recipients)
      revoke(target, revoked)
    } else if (selector.toLowerCase() === NATIVE_TRANSFER_SELECTOR && !sameAddress(target, ZERO_ADDRESS)) {
      if (isUnbind) revoke(ZERO_ADDRESS, [target])
      else allow(nativeToken, [{ account: target, permission: 'ALWAYS' }])
    }
  }

  return { entries: entries.filter(({ recipients }) => recipients.length > 0), baseline: live.entries }
}
