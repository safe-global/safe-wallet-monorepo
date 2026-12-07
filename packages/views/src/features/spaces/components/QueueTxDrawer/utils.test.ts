import { blockingIssues, truncateHex } from './utils'
import { SECURITY_ISSUES } from './storyData'

describe('blockingIssues', () => {
  it('keeps the critical and warning findings, in order, and leaves out info and passed checks', () => {
    const { delegate, untrusted, toSelf, trustedDelegate } = SECURITY_ISSUES

    expect(blockingIssues([untrusted, delegate, toSelf, trustedDelegate])).toEqual([untrusted, delegate])
  })
})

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
