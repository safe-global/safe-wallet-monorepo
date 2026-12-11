import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import type { AllowlistEntry } from '@safe-global/views/features/spaces/components/Policies/types'
import { mockAllowlistPolicy } from '../../../../../public/utils/allowlistPolicies'
import { MOCK_ADDRESSES, MOCK_TOKENS } from '../../../../../public/utils/policies'
import { buildAllowlistRules, getAllowedTokenAddresses } from '../allowlistForm'
import { hasAllowlistChanges, markAllowlistChanges, toAllowlistEditValues, toAllowlistRules } from '../allowlistEdit'

const { alice, bob, unresolved } = MOCK_ADDRESSES
const usdc = MOCK_TOKENS.usdc
const usdt = MOCK_TOKENS.usdt
const unknown = MOCK_TOKENS.unknown.address
const native = { address: ZERO_ADDRESS, symbol: 'ETH', decimals: 18, logoUri: null }

const entry = (token: AllowlistEntry['token'], accounts: string[]): AllowlistEntry => ({
  token,
  recipients: accounts.map((account) => ({ account, permission: 'ALWAYS' as const })),
})

describe('allowlistEdit', () => {
  describe('toAllowlistRules', () => {
    it('maps entries to token and recipient addresses', () => {
      const { entries } = mockAllowlistPolicy().data

      expect(toAllowlistRules(entries)).toEqual([
        { tokenAddress: usdc.address, recipients: [alice, bob, unresolved] },
        { tokenAddress: usdt.address, recipients: [alice, bob] },
      ])
    })
  })

  describe('toAllowlistEditValues', () => {
    it('should, when editing, give every live token its own card with its symbol and logo', () => {
      const entries = [entry(usdc, [alice]), entry({ ...usdt, logoUri: null }, [alice])]

      expect(toAllowlistEditValues(entries).entries.map(({ token }) => token)).toEqual([
        { address: usdc.address, symbol: usdc.symbol, logoUri: usdc.logoUri },
        { address: usdt.address, symbol: usdt.symbol, logoUri: undefined },
      ])
    })

    it('should, when a live token has no symbol, label it by its short address', () => {
      const nameless = { ...usdc, symbol: '' }

      expect(toAllowlistEditValues([entry(nameless, [alice])]).entries[0].token?.symbol).toBe(
        shortenAddress(usdc.address),
      )
    })

    it("should, when the live tokens have different recipients, put only each token's own recipients in its card", () => {
      const entries = [entry(usdc, [alice, bob]), entry(usdt, [alice.toLowerCase(), unresolved])]

      const cards = toAllowlistEditValues(entries).entries

      expect(cards.map(({ recipients }) => recipients)).toEqual([
        [{ address: checksumAddress(alice) }, { address: checksumAddress(bob) }],
        [{ address: checksumAddress(alice) }, { address: checksumAddress(unresolved) }],
      ])
    })

    it('should, when a live token is no longer held, keep it allowed', () => {
      const values = toAllowlistEditValues([entry(usdc, [alice]), entry(usdt, [alice])])

      expect(getAllowedTokenAddresses([usdt.address], values)).toEqual([usdt.address, usdc.address])
    })
  })

  describe('hasAllowlistChanges', () => {
    const entries = mockAllowlistPolicy().data.entries
    const baseline = toAllowlistRules(entries)

    it.each([
      ['held is a subset of live', [usdc.address]],
      ['live is a subset of held', [usdc.address, usdt.address, unknown]],
      ['held equals live', [usdc.address, usdt.address]],
    ])('should, when the form is untouched and %s, find no change', (_, held) => {
      const desired = buildAllowlistRules(held, toAllowlistEditValues(entries))

      expect(hasAllowlistChanges(baseline, desired)).toBe(false)
    })

    it('should, when the form is untouched with the native token, find no change', () => {
      const nativeEntries = [entry(native, [alice]), entry(usdc, [alice])]
      const desired = buildAllowlistRules([ZERO_ADDRESS, usdc.address], toAllowlistEditValues(nativeEntries))

      expect(hasAllowlistChanges(toAllowlistRules(nativeEntries), desired)).toBe(false)
    })

    it('should, when the form is untouched and the live recipients differ per token, find no change', () => {
      const uneven = [entry(usdc, [alice, bob]), entry(usdt, [alice])]
      const desired = buildAllowlistRules([usdc.address, usdt.address], toAllowlistEditValues(uneven))

      expect(hasAllowlistChanges(toAllowlistRules(uneven), desired)).toBe(false)
    })

    it('should, when a recipient of one token is given to another token, find a change', () => {
      const uneven = toAllowlistRules([entry(usdc, [alice, bob]), entry(usdt, [alice])])
      const widened = [uneven[0], { ...uneven[1], recipients: [alice, bob] }]

      expect(hasAllowlistChanges(uneven, widened)).toBe(true)
    })

    it('should, when a recipient is removed from one token, find a change', () => {
      const values = toAllowlistEditValues(entries)
      values.entries[0].recipients = values.entries[0].recipients.filter(({ address }) => address !== bob)

      expect(hasAllowlistChanges(baseline, buildAllowlistRules([], values))).toBe(true)
    })

    it('should, when a token is removed, find a change', () => {
      const values = toAllowlistEditValues(entries)
      values.entries = values.entries.filter(({ token }) => token?.address !== usdt.address)

      expect(hasAllowlistChanges(baseline, buildAllowlistRules([], values))).toBe(true)
    })

    it('should, when only the address case differs, find no change', () => {
      const even = [entry(usdc, [alice, bob]), entry(usdt, [alice, bob])]
      const evenRules = toAllowlistRules(even)
      const lower = evenRules.map(({ tokenAddress, recipients }) => ({
        tokenAddress: tokenAddress.toLowerCase(),
        recipients: recipients.map((r) => r.toLowerCase()),
      }))

      expect(lower).not.toEqual(evenRules)
      expect(hasAllowlistChanges(evenRules, lower)).toBe(false)
    })
  })

  describe('markAllowlistChanges', () => {
    const keyOf = (item: { id: string }) => item.id

    it('lists current items first, marking new ones added, then dropped ones removed', () => {
      const current = [{ id: 'a' }, { id: 'c' }]
      const previous = [{ id: 'a' }, { id: 'b' }]

      expect(markAllowlistChanges(current, previous, keyOf)).toEqual([
        { id: 'a' },
        { id: 'c', change: 'added' },
        { id: 'b', change: 'removed' },
      ])
    })
  })
})
