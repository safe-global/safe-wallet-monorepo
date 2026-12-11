import { groupByAddress, subtotalOf } from './safeGroups'

describe('groupByAddress', () => {
  it('groups the entries of one Safe account whatever the case of its address', () => {
    const groups = groupByAddress([
      { address: '0xAbC', chainId: '1' },
      { address: '0xdef', chainId: '1' },
      { address: '0xabc', chainId: '10' },
    ])

    expect(groups.map((group) => group.map((entry) => entry.chainId))).toEqual([['1', '10'], ['1']])
  })

  it('has no groups for no entries', () => {
    expect(groupByAddress([])).toEqual([])
  })
})

describe('subtotalOf', () => {
  it('sums the totals exactly', () => {
    expect(subtotalOf([{ total: '0.1' }, { total: '0.2' }])).toEqual({
      total: '0.3',
      isUnavailable: false,
      isPartial: false,
    })
  })

  it('is partial when some totals could not be read', () => {
    expect(subtotalOf([{ total: '5' }, { total: null }])).toEqual({ total: '5', isUnavailable: false, isPartial: true })
  })

  it('is unavailable when no total could be read', () => {
    expect(subtotalOf([{ total: null }])).toEqual({ total: null, isUnavailable: true, isPartial: false })
  })
})
