import { faker } from '@faker-js/faker'
import { getAddress } from 'ethers'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import type { TokenOption } from '@/utils/tokenOptions'
import type { SafeAccountOption } from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/types'
import { createAllowlistEntry, type AllowlistFormRecipient } from '../../types'
import { getAllowlistSafeLabel, toAllowlistRecipients, toAllowlistTokens } from '../allowlistDisplay'

const CHAIN_ID = '11155111'
const address = () => getAddress(faker.finance.ethereumAddress())
const token = (overrides: Partial<TokenOption> = {}): TokenOption => ({
  address: address(),
  symbol: 'USDC',
  name: 'USD Coin',
  decimals: 6,
  group: 'held',
  ...overrides,
})
const recipient = (overrides: Partial<AllowlistFormRecipient> = {}): AllowlistFormRecipient => ({
  address: address(),
  ...overrides,
})
const resolverWith =
  (contacts: Record<string, string>) =>
  (contact: string): string =>
    contacts[contact] ?? ''

describe('allowlistDisplay', () => {
  describe('toAllowlistTokens', () => {
    it('labels a token by symbol, then name, then short address, and keeps its logo', () => {
      const withSymbol = token({ logoUri: 'https://logo' })
      const nameOnly = token({ symbol: '', name: 'No Symbol' })
      const unknown = address()

      expect(toAllowlistTokens([withSymbol.address, nameOnly.address, unknown], [withSymbol, nameOnly])).toEqual([
        { address: withSymbol.address, symbol: 'USDC', logoUri: 'https://logo' },
        { address: nameOnly.address, symbol: 'No Symbol', logoUri: undefined },
        { address: unknown, symbol: shortenAddress(unknown), logoUri: undefined },
      ])
    })
  })

  describe('toAllowlistRecipients', () => {
    it('should, when cards share a recipient, list it once, named from the form or else the address book', () => {
      const named = recipient({ name: 'Alice' })
      const contact = recipient()
      const values = {
        entries: [
          createAllowlistEntry(undefined, [named, contact]),
          createAllowlistEntry(undefined, [{ ...named, address: named.address.toLowerCase() }]),
        ],
      }

      expect(toAllowlistRecipients(values, resolverWith({ [contact.address]: 'Bob' }))).toEqual([
        { address: named.address, name: 'Alice', isInAddressBook: false },
        { address: contact.address, name: 'Bob', isInAddressBook: true },
      ])
    })

    it('leaves a recipient the address book does not resolve unnamed and unmarked', () => {
      const contact = recipient()
      const values = { entries: [createAllowlistEntry(undefined, [contact])] }

      expect(toAllowlistRecipients(values, resolverWith({}))).toEqual([
        { address: contact.address, name: undefined, isInAddressBook: false },
      ])
    })
  })

  it('labels the Safe by name, else by short address, with its chain', () => {
    const safe: SafeAccountOption = { id: '', chainId: CHAIN_ID, address: address(), eligibility: 'signer' }

    expect(getAllowlistSafeLabel({ ...safe, name: 'Treasury' })).toBe(`Treasury on ${CHAIN_ID}`)
    expect(getAllowlistSafeLabel(safe)).toBe(`${shortenAddress(safe.address)} on ${CHAIN_ID}`)
  })
})
