import { faker } from '@faker-js/faker'
import { formatNativeValue, formatTokenAmount, isZeroValue, partyValue, text, toParty, tokenValue } from './format'
import { NATIVE, ONE_ETH, randomAddress } from './test-helpers'

describe('toParty', () => {
  it('keeps the address, name and logo', () => {
    const address = randomAddress()
    const logoUri = faker.image.url()

    expect(toParty({ value: address, name: 'Alice', logoUri })).toEqual({ address, name: 'Alice', logoUri })
  })

  it('turns a null name and logo into undefined', () => {
    const address = randomAddress()

    expect(toParty({ value: address, name: null, logoUri: null })).toEqual({
      address,
      name: undefined,
      logoUri: undefined,
    })
  })
})

describe('partyValue', () => {
  it('wraps the address as a party value', () => {
    const address = randomAddress()

    expect(partyValue({ value: address, name: 'Bob' })).toEqual({
      kind: 'party',
      party: { address, name: 'Bob', logoUri: undefined },
    })
  })
})

describe('text', () => {
  it('returns a text value with its tone', () => {
    expect(text('Unknown', 'muted')).toEqual({ kind: 'text', text: 'Unknown', tone: 'muted' })
  })

  it('leaves the tone undefined when none is given', () => {
    expect(text('Gas only')).toEqual({ kind: 'text', text: 'Gas only', tone: undefined })
  })
})

describe('formatTokenAmount', () => {
  it('formats a raw amount with the token decimals and symbol', () => {
    expect(formatTokenAmount('1500000', { decimals: 6, symbol: 'USDC' })).toBe('1.5 USDC')
  })
})

describe('tokenValue', () => {
  it('returns the formatted amount, logo and detail', () => {
    const logoUri = faker.image.url()

    expect(tokenValue(ONE_ETH, { decimals: 18, symbol: 'WETH', logoUri }, 'minimum')).toEqual({
      kind: 'token',
      amount: '1 WETH',
      logoUri,
      detail: 'minimum',
    })
  })

  it('turns a null logo into undefined', () => {
    expect(tokenValue(ONE_ETH, { decimals: 18, symbol: 'WETH', logoUri: null })).toEqual({
      kind: 'token',
      amount: '1 WETH',
      logoUri: undefined,
      detail: undefined,
    })
  })
})

describe('isZeroValue', () => {
  it.each([
    ['0', true],
    ['0x0', true],
    ['1', false],
    [null, false],
    [undefined, false],
    ['', false],
    ['not-a-number', false],
  ])('reads %p as zero: %p', (value, expected) => {
    expect(isZeroValue(value)).toBe(expected)
  })
})

describe('formatNativeValue', () => {
  it('formats a non-zero value in the native currency', () => {
    expect(formatNativeValue('1500000000000000000', NATIVE)).toBe('1.5 ETH')
  })

  it('returns undefined for a zero value', () => {
    expect(formatNativeValue('0', NATIVE)).toBeUndefined()
  })

  it.each([null, undefined, ''])('returns undefined when the value is %p', (value) => {
    expect(formatNativeValue(value, NATIVE)).toBeUndefined()
  })

  it('returns undefined when the native currency is unknown', () => {
    expect(formatNativeValue(ONE_ETH)).toBeUndefined()
  })

  it('returns undefined when the value is not a number', () => {
    expect(formatNativeValue('not-a-number', NATIVE)).toBeUndefined()
  })
})
