import { faker } from '@faker-js/faker'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import {
  RECIPIENT_DUPLICATE_ERROR,
  RECIPIENT_IS_SAFE_ERROR,
  RECIPIENT_RESERVED_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import {
  createAllowlistEntry,
  createDefaultAllowlistValues,
  type AllowlistFormRecipient,
  type AllowlistToken,
  type RecipientAllowlistFormValues,
} from '../../types'
import {
  buildAllowlistRules,
  getAllowedTokenAddresses,
  getAllRecipients,
  isAllowlistComplete,
  parsePastedRecipient,
  toggleByAddress,
  validateAllowlistRecipient,
} from '../allowlistForm'

const address = fakerChecksummedAddress
const token = (overrides: Partial<AllowlistToken> = {}): AllowlistToken => ({
  address: address(),
  symbol: faker.finance.currencyCode(),
  ...overrides,
})
const recipient = (overrides: Partial<AllowlistFormRecipient> = {}): AllowlistFormRecipient => ({
  address: address(),
  ...overrides,
})
const card = (picked?: AllowlistToken, recipients: AllowlistFormRecipient[] = []) =>
  createAllowlistEntry(picked, recipients)
const values = (...entries: ReturnType<typeof card>[]): RecipientAllowlistFormValues => ({ entries })

describe('allowlistForm', () => {
  describe('createDefaultAllowlistValues', () => {
    it('should, when a form starts, hold one card with no token and no recipient', () => {
      expect(createDefaultAllowlistValues()).toEqual({ entries: [{ id: expect.any(String), recipients: [] }] })
    })

    it('should, when two cards are created, key them apart', () => {
      expect(card().id).not.toBe(card().id)
    })
  })

  describe('getAllowedTokenAddresses', () => {
    it('should, when held and other tokens are picked, list the held ones first in held order, then the rest as picked', () => {
      const [firstHeld, secondHeld, notPicked] = [address(), address(), address()]
      const custom = token()

      const result = getAllowedTokenAddresses(
        [firstHeld, notPicked, secondHeld],
        values(card(custom), card(token({ address: secondHeld })), card(token({ address: firstHeld }))),
      )

      expect(result).toEqual([firstHeld, secondHeld, custom.address])
    })

    it('should, when a card has no token yet, leave it out', () => {
      const picked = token()

      expect(getAllowedTokenAddresses([], values(card(picked), card()))).toEqual([picked.address])
    })
  })

  describe('getAllRecipients', () => {
    it('should, when cards share a recipient in different cases, list it once as first picked', () => {
      const first = recipient({ name: 'Alice' })
      const second = recipient({ address: first.address.toLowerCase(), name: 'Alice (old)' })
      const other = recipient()

      expect(getAllRecipients(values(card(token(), [first, other]), card(token(), [second])))).toEqual([first, other])
    })
  })

  describe('buildAllowlistRules', () => {
    it("should, when each card has its own recipients, give each token only its card's recipients", () => {
      const [usdc, dai] = [token(), token()]
      const [alice, bob] = [recipient(), recipient()]

      const rules = buildAllowlistRules([], values(card(usdc, [alice, bob]), card(dai, [bob])))

      expect(rules).toEqual([
        { tokenAddress: usdc.address, recipients: [alice.address, bob.address] },
        { tokenAddress: dai.address, recipients: [bob.address] },
      ])
    })

    it('should, when the native token has several recipients, return one native rule listing them all', () => {
      const [r1, r2] = [recipient(), recipient()]

      const rules = buildAllowlistRules([ZERO_ADDRESS], values(card(token({ address: ZERO_ADDRESS }), [r1, r2])))

      expect(rules).toEqual([{ tokenAddress: ZERO_ADDRESS, recipients: [r1.address, r2.address] }])
    })

    it('should, when a held token is picked after another, list the held one first', () => {
      const [other, held] = [token(), token()]
      const r = recipient()

      const rules = buildAllowlistRules([held.address], values(card(other, [r]), card(held, [r])))

      expect(rules.map(({ tokenAddress }) => tokenAddress)).toEqual([held.address, other.address])
    })

    it('should, when a card has no recipient, give its token no rule', () => {
      const kept = token()

      const rules = buildAllowlistRules([], values(card(kept, [recipient()]), card(token())))

      expect(rules.map(({ tokenAddress }) => tokenAddress)).toEqual([kept.address])
    })

    it('should, when addresses are lowercase, checksum them', () => {
      const picked = token()
      const r = recipient()

      const rules = buildAllowlistRules(
        [],
        values(
          card({ ...picked, address: picked.address.toLowerCase() }, [{ ...r, address: r.address.toLowerCase() }]),
        ),
      )

      expect(rules).toEqual([{ tokenAddress: picked.address, recipients: [r.address] }])
    })

    it('should, when a recipient is listed twice in different cases, list it once', () => {
      const r = recipient()

      const rules = buildAllowlistRules([], values(card(token(), [r, { ...r, address: r.address.toLowerCase() }])))

      expect(rules[0].recipients).toEqual([r.address])
    })
  })

  describe('isAllowlistComplete', () => {
    it('should, when a card has no token, be false', () => {
      expect(isAllowlistComplete(values(card(token(), [recipient()]), card(undefined, [recipient()])))).toBe(false)
    })

    it('should, when a card has no recipient, be false', () => {
      expect(isAllowlistComplete(values(card(token(), [recipient()]), card(token())))).toBe(false)
    })

    it('should, when there is no card, be false', () => {
      expect(isAllowlistComplete(values())).toBe(false)
    })

    it('should, when every card has a token and a recipient, be true', () => {
      expect(isAllowlistComplete(values(card(token(), [recipient()]), card(token(), [recipient()])))).toBe(true)
    })
  })

  describe('toggleByAddress', () => {
    it('should, when the address is not listed, append the item', () => {
      const listed = token()
      const added = token()

      expect(toggleByAddress([listed], added)).toEqual([listed, added])
    })

    it('should, when the address is listed in another case, take it out', () => {
      const listed = recipient()
      const other = recipient()

      expect(toggleByAddress([listed, other], { address: listed.address.toLowerCase() })).toEqual([other])
    })
  })

  describe('validateAllowlistRecipient', () => {
    const safeAddress = address()

    it('should, when the address is the Safe in another case, reject it', () => {
      expect(validateAllowlistRecipient(safeAddress.toLowerCase(), { safeAddress, existing: [] })).toBe(
        RECIPIENT_IS_SAFE_ERROR,
      )
    })

    it('should, when the address is reserved, reject it', () => {
      expect(validateAllowlistRecipient(ZERO_ADDRESS, { safeAddress, existing: [] })).toBe(RECIPIENT_RESERVED_ERROR)
    })

    it('should, when the address is already a recipient in another case, reject it', () => {
      const existing = recipient()

      expect(validateAllowlistRecipient(existing.address.toLowerCase(), { safeAddress, existing: [existing] })).toBe(
        RECIPIENT_DUPLICATE_ERROR,
      )
    })

    it('should, when the address is fresh, accept it', () => {
      expect(validateAllowlistRecipient(address(), { safeAddress, existing: [recipient()] })).toBeUndefined()
    })
  })

  describe('parsePastedRecipient', () => {
    const safeAddress = address()
    const options = { safeAddress, chainShortName: 'sep', existing: [] }

    it.each(['Alice', '0x12', ''])('should, when the query %p does not read as an address, return nothing', (query) => {
      expect(parsePastedRecipient(query, options)).toBeUndefined()
    })

    it('should, when a lowercase address is pasted with spaces, return it checksummed', () => {
      const pasted = address()

      expect(parsePastedRecipient(`  ${pasted.toLowerCase()} `, options)).toEqual({ address: pasted, error: undefined })
    })

    it("should, when the address has the chain's prefix, accept it without the prefix", () => {
      const pasted = address()

      expect(parsePastedRecipient(`sep:${pasted}`, options)).toEqual({ address: pasted, error: undefined })
    })

    it("should, when the prefix is another chain's, say so", () => {
      expect(parsePastedRecipient(`eth:${address()}`, options)?.error).toBe(`"eth" doesn't match the current chain`)
    })

    it('should, when the checksum is wrong, say so', () => {
      const pasted = address()
      const broken = pasted.replace(/[a-fA-F]/, (letter) =>
        letter === letter.toLowerCase() ? letter.toUpperCase() : letter.toLowerCase(),
      )

      expect(parsePastedRecipient(broken, options)?.error).toBe('Invalid address checksum')
    })

    it.each([
      ['the Safe itself', () => safeAddress, RECIPIENT_IS_SAFE_ERROR],
      ['a reserved address', () => ZERO_ADDRESS, RECIPIENT_RESERVED_ERROR],
    ])('should, when the address is %s, return its error', (_, pasted, error) => {
      expect(parsePastedRecipient(pasted(), options)?.error).toBe(error)
    })

    it('should, when the address is already a recipient, return the duplicate error', () => {
      const existing = recipient()

      expect(parsePastedRecipient(existing.address, { ...options, existing: [existing] })?.error).toBe(
        RECIPIENT_DUPLICATE_ERROR,
      )
    })
  })
})
