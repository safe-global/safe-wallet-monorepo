import { faker } from '@faker-js/faker'
import {
  TypeSectionKind,
  type BatchAction,
  type TypeSectionProps,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/variants/types'
import { withAddressBookNames } from './addressBookNames'
import { randomAddress } from './test-helpers'

const batch = (items: BatchAction[]): TypeSectionProps => ({
  kind: TypeSectionKind.BATCH,
  summary: `${items.length} actions`,
  rows: [],
  actions: { state: 'ready', items },
})

describe('withAddressBookNames', () => {
  const token = randomAddress()
  const recipient = randomAddress()
  const spender = randomAddress()
  const contactName = faker.person.firstName()
  const action: BatchAction = {
    id: '0',
    method: 'transfer',
    call: 'transfer',
    to: { address: token, name: 'USD Coin', logoUri: 'usdc.png' },
    value: { kind: 'text', text: '0 ETH' },
    parameters: [
      { id: 'parameter-0', label: 'spender', value: { kind: 'party', party: { address: spender } } },
      { id: 'parameter-1', label: 'amount', value: { kind: 'mono', text: '1500000' } },
    ],
    transfer: { amount: '1.5 USDC', symbol: 'USDC', recipient: { address: recipient, name: 'Gateway name' } },
  }

  it('names the contract, the recipient and the address arguments of each action from the address book', () => {
    const names: Record<string, string> = {
      [token]: 'My USDC',
      [recipient]: contactName,
      [spender]: 'Router',
    }

    const result = withAddressBookNames(batch([action]), (address) => names[address])

    expect(result).toEqual(
      batch([
        {
          ...action,
          to: { address: token, name: 'My USDC', logoUri: 'usdc.png' },
          parameters: [
            {
              id: 'parameter-0',
              label: 'spender',
              value: { kind: 'party', party: { address: spender, name: 'Router' } },
            },
            action.parameters[1],
          ],
          transfer: { ...action.transfer!, recipient: { address: recipient, name: contactName } },
        },
      ]),
    )
  })

  it("keeps the gateway's name for an address the address book doesn't know", () => {
    const result = withAddressBookNames(batch([action]), () => undefined)

    expect(result).toEqual(batch([action]))
  })

  it('leaves a batch whose actions are still loading as it is', () => {
    const loading: TypeSectionProps = {
      kind: TypeSectionKind.BATCH,
      summary: '2 actions',
      rows: [],
      actions: { state: 'loading' },
    }

    expect(withAddressBookNames(loading, () => 'Alice')).toBe(loading)
  })

  it('leaves a section that is not a batch as it is', () => {
    const none: TypeSectionProps = { kind: TypeSectionKind.NONE }

    expect(withAddressBookNames(none, () => 'Alice')).toBe(none)
  })
})
