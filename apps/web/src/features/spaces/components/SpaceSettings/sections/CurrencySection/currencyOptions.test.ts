import { currencyLabel, toCurrencyOptions } from './currencyOptions'

describe('currencyLabel', () => {
  it('adds the English name of a known currency', () => {
    expect(currencyLabel('EUR')).toBe('EUR · Euro')
  })

  it('keeps the code as the gateway sends it', () => {
    expect(currencyLabel('chf')).toBe('chf · Swiss Franc')
  })

  it('shows only the code when the currency has no known name', () => {
    expect(currencyLabel('ETH')).toBe('ETH')
  })
})

describe('toCurrencyOptions', () => {
  it('keeps the order of the supported codes', () => {
    expect(toCurrencyOptions(['USD', 'GBP'])).toEqual([
      { value: 'USD', label: 'USD · US Dollar' },
      { value: 'GBP', label: 'GBP · British Pound' },
    ])
  })
})
