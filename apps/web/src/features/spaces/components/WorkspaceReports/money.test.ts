import {
  addDecimals,
  formatChangePercent,
  formatMoney,
  formatQuantity,
  formatSignedMoney,
  subtractDecimals,
} from './money'

describe('addDecimals', () => {
  it('adds without the rounding of floating point numbers', () => {
    expect(addDecimals(['0.1', '0.2'])).toBe('0.3')
    expect(addDecimals(['9007199254740993.01', '1'])).toBe('9007199254740994.01')
  })

  it('adds negative values and an empty list', () => {
    expect(addDecimals(['-200000', '1200000.5'])).toBe('1000000.5')
    expect(addDecimals([])).toBe('0')
  })

  it('has no sum when a value is not a decimal string', () => {
    expect(addDecimals(['1', '1e5'])).toBeNull()
    expect(addDecimals(['1', ''])).toBeNull()
  })
})

describe('subtractDecimals', () => {
  it('subtracts exactly', () => {
    expect(subtractDecimals('18558546.5', '438212.38')).toBe('18120334.12')
  })
})

describe('formatMoney', () => {
  it('formats the decimal string with the currency symbol', () => {
    expect(formatMoney('18558546.5', 'USD')).toBe('$18,558,546.50')
    expect(formatMoney('1045923.55', 'EUR')).toBe('€1,045,923.55')
  })

  it('keeps digits a JS number would lose', () => {
    expect(formatMoney('9007199254740993.01', 'USD')).toBe('$9,007,199,254,740,993.01')
  })

  it('uses a minus sign for debt', () => {
    expect(formatMoney('-200000', 'USD')).toBe('−$200,000.00')
  })

  it('shows a dash instead of throwing when the amount is malformed', () => {
    expect(formatMoney('1e5', 'USD')).toBe('—')
    expect(formatMoney('abc', 'USD')).toBe('—')
    expect(formatSignedMoney('', 'USD')).toBe('—')
    expect(formatQuantity('1,5')).toBe('—')
  })
})

describe('formatSignedMoney', () => {
  it('signs a change', () => {
    expect(formatSignedMoney('301840.22', 'USD')).toBe('+$301,840.22')
    expect(formatSignedMoney('-4543.07', 'USD')).toBe('−$4,543.07')
  })
})

describe('formatQuantity', () => {
  it('groups the digits and keeps up to 6 decimals', () => {
    expect(formatQuantity('6410000.5')).toBe('6,410,000.5')
    expect(formatQuantity('0.123456789')).toBe('0.123457')
    expect(formatQuantity('-14.5', true)).toBe('−14.5')
    expect(formatQuantity('120000', true)).toBe('+120,000')
  })
})

describe('formatChangePercent', () => {
  it('relates the change to the value before it', () => {
    expect(formatChangePercent('438212.38', '18558546.5')).toBe('+2.4%')
    expect(formatChangePercent('-4543.07', '2120000')).toBe('−0.2%')
  })

  it('has no percent when there was nothing before', () => {
    expect(formatChangePercent('100', '100')).toBeUndefined()
  })

  it('has no percent when an amount is malformed', () => {
    expect(formatChangePercent('1e2', '100')).toBeUndefined()
  })
})
