import { faker } from '@faker-js/faker'
import type { QueueListItem } from '../../SpaceQueueTable/queueList'
import { getNavigation, isTxEntry } from './navigation'
import { queueTxEntry, txAtNonce } from './test-helpers'

describe('isTxEntry', () => {
  it('is true for a transaction row', () => {
    expect(isTxEntry(queueTxEntry(txAtNonce(1)))).toBe(true)
  })

  it('is false for any other row', () => {
    const conflict: QueueListItem = {
      kind: 'conflict',
      key: faker.string.uuid(),
      scopeKey: 'scope',
      safeAddress: faker.finance.ethereumAddress(),
      chainId: '1',
      size: 2,
    }

    expect(isTxEntry(conflict)).toBe(false)
  })
})

describe('getNavigation', () => {
  const ids = ['a', 'b', 'c']

  it('gives the previous and next ids of a transaction in the middle', () => {
    expect(getNavigation(ids, 'b')).toEqual({ index: 1, count: 3, previousId: 'a', nextId: 'c' })
  })

  it('has no previous id at the first transaction', () => {
    expect(getNavigation(ids, 'a')).toEqual({ index: 0, count: 3, previousId: undefined, nextId: 'b' })
  })

  it('has no next id at the last transaction', () => {
    expect(getNavigation(ids, 'c')).toEqual({ index: 2, count: 3, previousId: 'b', nextId: undefined })
  })

  it('has no neighbours when the id is not among the rows', () => {
    expect(getNavigation(ids, 'z')).toEqual({ index: -1, count: 3, previousId: undefined, nextId: undefined })
  })

  it('has no neighbours when no transaction is open', () => {
    expect(getNavigation(ids, undefined)).toEqual({ index: -1, count: 3, previousId: undefined, nextId: undefined })
  })

  it('has no neighbours when the only row is open', () => {
    expect(getNavigation(['a'], 'a')).toEqual({ index: 0, count: 1, previousId: undefined, nextId: undefined })
  })
})
