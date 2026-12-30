import { faker } from '@faker-js/faker'
import { isFiatCode, isGatewayTxId, isMessageHash, isSafeTxHash } from '../gatewayParams'

const hash = () => faker.string.hexadecimal({ length: 64 })
const address = () => faker.finance.ethereumAddress()

const INVALID = ['', 'a', 'a b', undefined, null, 1, [['a']]]

describe.each([
  ['isSafeTxHash', isSafeTxHash],
  ['isMessageHash', isMessageHash],
])('%s', (_, isHash) => {
  it('accepts a 32 byte hash', () => {
    expect(isHash(hash())).toBe(true)
  })

  it.each([
    ...INVALID,
    '0x123',
    address(),
    hash().slice(2),
    `${hash()}0`,
    `${hash()}/1`,
    `${hash()}\n`,
    `multisig_${address()}_${hash()}`,
  ])('rejects %j', (value) => {
    expect(isHash(value)).toBe(false)
  })
})

describe('isGatewayTxId', () => {
  it.each([
    `multisig_${address()}_${hash()}`,
    `module_${address()}_i${faker.string.hexadecimal({ length: 32, prefix: '' })}`,
    `transfer_${address()}_e${faker.string.hexadecimal({ length: 64, prefix: '' })}12`,
    `transfer_${address()}_i${faker.string.hexadecimal({ length: 64, prefix: '' })}0,1,2`,
  ])('accepts %s', (value) => {
    expect(isGatewayTxId(value)).toBe(true)
  })

  it.each([
    ...INVALID,
    hash(),
    `multisig_${hash()}`,
    `multisig_${address()}_`,
    `multisig_${address()}_${hash()}/1`,
    `multisig_${address()}_${hash()}\n`,
    `multisig_${address().slice(2)}_${hash()}`,
    `x/multisig_${address()}_${hash()}`,
    `other_${address()}_${hash()}`,
  ])('rejects %j', (value) => {
    expect(isGatewayTxId(value)).toBe(false)
  })
})

describe('isFiatCode', () => {
  it.each(['usd', 'USD', 'EUR', 'BTC'])('accepts %s', (value) => {
    expect(isFiatCode(value)).toBe(true)
  })

  it.each(['', 'usd-eur', 'usd1', 'us d', '840', undefined, null, 840])('rejects %j', (value) => {
    expect(isFiatCode(value)).toBe(false)
  })
})
