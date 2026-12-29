import { faker } from '@faker-js/faker'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import type { AllowlistEntry, PolicyTokenInfo } from '@safe-global/views/features/spaces/components/Policies/types'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { getAllowlistRowRecipients, toAllowlistIslands } from '../allowlistIslands'

const token = (address: string = fakerChecksummedAddress()): PolicyTokenInfo => ({
  address,
  symbol: faker.finance.currencyCode(),
  decimals: 18,
  logoUri: faker.image.url(),
})

const entry = (tokenInfo: PolicyTokenInfo, recipients: string[]): AllowlistEntry => ({
  token: tokenInfo,
  recipients: recipients.map((account) => ({ account, permission: 'ALWAYS' })),
})

describe('toAllowlistIslands', () => {
  it('should, when the allowlist is in force, give each token one island with its recipients and no marks', () => {
    const [usdc, dai] = [token(), token()]
    const [alice, bob] = [fakerChecksummedAddress(), fakerChecksummedAddress()]

    const islands = toAllowlistIslands({ entries: [entry(usdc, [alice, bob]), entry(dai, [alice])] })

    expect(islands).toEqual([
      {
        token: { address: usdc.address, symbol: usdc.symbol, logoUri: usdc.logoUri },
        recipients: [
          { address: alice, name: undefined, isInAddressBook: false },
          { address: bob, name: undefined, isInAddressBook: false },
        ],
      },
      {
        token: { address: dai.address, symbol: dai.symbol, logoUri: dai.logoUri },
        recipients: [{ address: alice, name: undefined, isInAddressBook: false }],
      },
    ])
  })

  it('should, when the native asset has several recipients, give it one island holding all of them', () => {
    const native = token(ZERO_ADDRESS)
    const recipients = [fakerChecksummedAddress(), fakerChecksummedAddress(), fakerChecksummedAddress()]

    const islands = toAllowlistIslands({ entries: [entry(native, recipients)] })

    expect(islands).toHaveLength(1)
    expect(islands[0].recipients.map(({ address }) => address)).toEqual(recipients)
  })

  it('should, on the row of an edit, mark against the rules in force what each token gains and loses', () => {
    const [usdc, dai, weth] = [token(), token(), token()]
    const [alice, bob, carol] = [fakerChecksummedAddress(), fakerChecksummedAddress(), fakerChecksummedAddress()]

    const islands = toAllowlistIslands({
      entries: [entry(usdc, [alice, carol]), entry(weth, [bob])],
      baseline: [entry(usdc, [alice, bob]), entry(dai, [alice])],
    })

    expect(
      islands.map(({ token: { address, change }, recipients }) => ({
        address,
        change,
        recipients: recipients.map((recipient) => [recipient.address, recipient.change]),
      })),
    ).toEqual([
      {
        address: usdc.address,
        change: undefined,
        recipients: [
          [alice, undefined],
          [carol, 'added'],
          [bob, 'removed'],
        ],
      },
      { address: weth.address, change: 'added', recipients: [[bob, 'added']] },
      { address: dai.address, change: 'removed', recipients: [[alice, 'removed']] },
    ])
  })

  it('should, on the row of a removal, mark every token and recipient of the rules in force as removed', () => {
    const usdc = token()
    const [alice, bob] = [fakerChecksummedAddress(), fakerChecksummedAddress()]

    const islands = toAllowlistIslands({ entries: [], baseline: [entry(usdc, [alice, bob])] })

    expect(islands).toEqual([
      {
        token: { address: usdc.address, symbol: usdc.symbol, logoUri: usdc.logoUri, change: 'removed' },
        recipients: [
          { address: alice, name: undefined, isInAddressBook: false, change: 'removed' },
          { address: bob, name: undefined, isInAddressBook: false, change: 'removed' },
        ],
      },
    ])
  })

  it('should name a recipient from the address book, whatever the casing of its key', () => {
    const alice = fakerChecksummedAddress()
    const name = faker.person.firstName()

    const [island] = toAllowlistIslands({ entries: [entry(token(), [alice])] }, { [alice.toLowerCase()]: name })

    expect(island.recipients).toEqual([{ address: alice, name, isInAddressBook: true }])
  })
})

describe('getAllowlistRowRecipients', () => {
  it('should, on the row of a change, list the recipients after it, then the ones it takes away', () => {
    const usdc = token()
    const [alice, bob, carol] = [fakerChecksummedAddress(), fakerChecksummedAddress(), fakerChecksummedAddress()]

    const recipients = getAllowlistRowRecipients({
      entries: [entry(usdc, [alice, carol])],
      baseline: [entry(usdc, [alice, bob])],
    })

    expect(recipients).toEqual([alice, carol, bob])
  })
})
