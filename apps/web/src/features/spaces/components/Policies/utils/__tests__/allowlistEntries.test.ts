import { faker } from '@faker-js/faker'
import { getAddress } from 'ethers'
import type { AllowlistEntry, PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'
import { entryFor } from '../allowlistEntries'

const tokenInfo = (address = getAddress(faker.finance.ethereumAddress())): PolicyTokenInfo => ({
  address,
  symbol: faker.finance.currencyCode(),
  decimals: faker.helpers.arrayElement([6, 18]),
  logoUri: faker.image.url(),
})

const recipient = () => ({ account: getAddress(faker.finance.ethereumAddress()), permission: 'ALWAYS' as const })

describe('entryFor', () => {
  it('should append an empty entry for a token without one', () => {
    const listed: AllowlistEntry = { token: tokenInfo(), recipients: [recipient()] }
    const entries = [listed]
    const token = tokenInfo()

    const entry = entryFor(entries, token)

    expect(entry).toEqual({ token, recipients: [] })
    expect(entries).toEqual([listed, entry])
  })

  it('should return the entry the token already has, without adding another', () => {
    const token = tokenInfo()
    const listed: AllowlistEntry = { token, recipients: [recipient()] }
    const entries = [listed]

    expect(entryFor(entries, token)).toBe(listed)
    expect(entries).toHaveLength(1)
  })

  it('should match the token by address only, keeping the token the entry was made with', () => {
    const token = tokenInfo()
    const listed: AllowlistEntry = { token, recipients: [] }
    const entries = [listed]

    const entry = entryFor(entries, { ...tokenInfo(token.address.toLowerCase()), symbol: faker.finance.currencyCode() })

    expect(entry).toBe(listed)
    expect(entry.token).toBe(token)
    expect(entries).toHaveLength(1)
  })

  it('should let recipients added through the returned entry show in the list', () => {
    const entries: AllowlistEntry[] = []
    const token = tokenInfo()
    const added = recipient()

    entryFor(entries, token).recipients.push(added)
    entryFor(entries, token).recipients.push(added)

    expect(entries).toEqual([{ token, recipients: [added, added] }])
  })
})
