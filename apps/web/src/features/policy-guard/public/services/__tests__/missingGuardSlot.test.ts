import { getMissingGuardSlot } from '../missingGuardSlot'

const GUARD = '0x00000000000000000000000000000000000000a1'
const OTHER_GUARD = '0x00000000000000000000000000000000000000b2'

describe('getMissingGuardSlot', () => {
  it('finds no missing slot when one guard holds both', () => {
    expect(getMissingGuardSlot({ transaction: GUARD, module: GUARD })).toBeUndefined()
  })

  it('compares the two slots without regard to letter case', () => {
    expect(getMissingGuardSlot({ transaction: GUARD.toUpperCase().replace('0X', '0x'), module: GUARD })).toBeUndefined()
  })

  it('finds no missing slot when neither slot holds a guard', () => {
    expect(getMissingGuardSlot({})).toBeUndefined()
  })

  it('reports the module slot when only the transaction slot holds the guard', () => {
    expect(getMissingGuardSlot({ transaction: GUARD })).toBe('module')
  })

  it('reports the transaction slot when only the module slot holds the guard', () => {
    expect(getMissingGuardSlot({ module: GUARD })).toBe('transaction')
  })

  it('reports the module slot when it holds a different guard', () => {
    expect(getMissingGuardSlot({ transaction: GUARD, module: OTHER_GUARD })).toBe('module')
  })
})
