import { truncateHex } from './utils'

describe('truncateHex', () => {
  it('keeps a value that fits', () => {
    const value = '0x' + 'a'.repeat(140)

    expect(truncateHex(value)).toBe(value)
  })

  it('cuts a longer value and ends it with an ellipsis', () => {
    const value = '0x' + 'a'.repeat(141)

    expect(truncateHex(value)).toBe(value.slice(0, 140) + '…')
  })

  it('cuts at a custom length', () => {
    expect(truncateHex('0x123456', 4)).toBe('0x12…')
  })
})
