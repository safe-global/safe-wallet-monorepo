import { faker } from '@faker-js/faker'
import { isFiatCode, isMultisigTxId, isSafeTxHash } from '../gatewayParams'

const hash = () => faker.string.hexadecimal({ length: 64 })
const address = () => faker.finance.ethereumAddress()

const INVALID = ['', 'a', 'a b', undefined, null, 1, ['a']]

describe('isSafeTxHash', () => {
  it('accepts a 32 byte hash', () => {
    expect(isSafeTxHash(hash())).toBe(true)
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
    expect(isSafeTxHash(value)).toBe(false)
  })
})

describe('isMultisigTxId', () => {
  it('accepts a multisig id', () => {
    expect(isMultisigTxId(`multisig_${address()}_${hash()}`)).toBe(true)
  })

  it.each([
    ...INVALID,
    hash(),
    `multisig_${hash()}`,
    `multisig_${address()}_`,
    `multisig_${address()}_${hash().slice(2)}`,
    `multisig_${address()}_${hash()}0`,
    `multisig_${address()}_${hash()}/1`,
    `multisig_${address()}_${hash()}\n`,
    `multisig_${address().slice(2)}_${hash()}`,
    `x/multisig_${address()}_${hash()}`,
    `module_${address()}_${hash()}`,
    `transfer_${address()}_${hash()}`,
  ])('rejects %j', (value) => {
    expect(isMultisigTxId(value)).toBe(false)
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
