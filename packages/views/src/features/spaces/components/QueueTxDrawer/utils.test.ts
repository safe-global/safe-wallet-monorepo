import type { QueueTxConflicts, QueueTxFlag } from './types'
import { hasConflicts, truncateHex } from './utils'

const successFlag: QueueTxFlag = { key: 'delegate', label: 'Delegate call', variant: 'success', hint: '' }
const sameNonce = { id: 'tx', nonce: 4, label: 'Call approve', signatures: '1 of 2 signed', onOpen: () => {} }
const runsAfter = { nonce: 3, earlier: 1, detail: '#3 is waiting on other signers.' }

const conflicts = (overrides: Partial<QueueTxConflicts> = {}): QueueTxConflicts => ({
  sameNonce: [],
  flags: [],
  ...overrides,
})

describe('hasConflicts', () => {
  it('is false when there is nothing to report', () => {
    expect(hasConflicts(conflicts())).toBe(false)
  })

  it.each([
    ['it runs after another nonce', conflicts({ runsAfter })],
    ['another transaction shares its nonce', conflicts({ sameNonce: [sameNonce] })],
    ['it has a flag', conflicts({ flags: [successFlag] })],
  ])('is true when %s', (_, value) => {
    expect(hasConflicts(value)).toBe(true)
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
