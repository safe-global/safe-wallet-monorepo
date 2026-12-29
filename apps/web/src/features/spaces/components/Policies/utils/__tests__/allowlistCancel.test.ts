import type { Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import { asActivePolicy, mockPendingPolicy, mockSpendingLimitPolicy } from '../../../../public/utils/policies'
import {
  MOCK_CHANGE_ROOT,
  mockActiveAllowlist,
  mockAllowlistCancel,
  mockAllowlistChangePending,
  mockAllowlistRemovalScheduled,
  mockPendingAllowlist,
  mockProcessingAllowlist,
  withChangeRoot,
} from '../../../../public/utils/allowlistPolicies'
import {
  changeOperationOf,
  changeRootOf,
  findCancelRow,
  findCancelledChange,
  isCancelRow,
  toAllowlistCancelId,
} from '../allowlistCancel'

describe('toAllowlistCancelId', () => {
  it('should derive the id of the cancel row from the id of the row of its change', () => {
    expect(toAllowlistCancelId('allowlist:1:0xabc:change')).toBe('allowlist:1:0xabc:change:cancel')
  })
})

describe('isCancelRow', () => {
  it('should, when the queued transaction of the row cancels a change, say it is a cancel row', () => {
    expect(isCancelRow(mockAllowlistCancel(mockAllowlistChangePending()))).toBe(true)
  })

  it('should, when the cancel executed and is not served yet, still say it is a cancel row', () => {
    const executed: Policy = { ...mockAllowlistCancel(mockAllowlistChangePending()), status: 'activating' }

    expect(isCancelRow(executed)).toBe(true)
  })

  it.each([
    ['requests a change', mockPendingAllowlist({ step: 'request' })],
    ['applies a change', mockPendingAllowlist({ step: 'apply' })],
    ['takes the guard off', mockPendingAllowlist({ step: 'remove-guard' })],
    ['sets the allowlist up', mockPendingAllowlist({ appliesOnExecution: true })],
  ])('should, when the queued transaction of the row %s, say it is no cancel row', (_, policy) => {
    expect(isCancelRow(policy)).toBe(false)
  })

  it('should, when the row shows the rules in force or a change that waits to be applied, say it is no cancel row', () => {
    expect(isCancelRow(mockActiveAllowlist())).toBe(false)
    expect(isCancelRow(withChangeRoot(mockAllowlistChangePending()))).toBe(false)
  })

  it('should, when the row is no allowlist, say it is no cancel row', () => {
    expect(isCancelRow(mockPendingPolicy())).toBe(false)
    expect(isCancelRow(asActivePolicy(mockSpendingLimitPolicy()))).toBe(false)
  })
})

describe('changeRootOf', () => {
  it('should, when the row shows a change that waits to be applied, read the root of that change', () => {
    expect(changeRootOf(withChangeRoot(mockAllowlistChangePending()))).toBe(MOCK_CHANGE_ROOT)
  })

  it('should, when the row shows a queued transaction, read the root that transaction names', () => {
    expect(changeRootOf(mockPendingAllowlist({ step: 'apply', root: MOCK_CHANGE_ROOT }))).toBe(MOCK_CHANGE_ROOT)
  })

  it('should, when the row shows the rules in force alone, read no root', () => {
    expect(changeRootOf(mockActiveAllowlist())).toBeUndefined()
  })

  it('should, when the root of the waiting change is not known, read no root', () => {
    expect(changeRootOf(mockAllowlistChangePending())).toBeUndefined()
  })
})

describe('changeOperationOf', () => {
  it('should, when the row shows a removal that waits to be applied, read the removal', () => {
    expect(changeOperationOf(mockAllowlistRemovalScheduled())).toBe('remove')
  })

  it('should, when the row shows a queued transaction, read what that transaction does to the allowlist', () => {
    expect(changeOperationOf(mockPendingAllowlist({ operation: 'update', step: 'request' }))).toBe('update')
  })

  it('should, when the row shows the rules in force alone, read no operation', () => {
    expect(changeOperationOf(mockActiveAllowlist())).toBeUndefined()
  })
})

describe('findCancelRow', () => {
  it('should, when a cancel is queued for the change, find its row', () => {
    const change = withChangeRoot(mockAllowlistChangePending())
    const cancel = mockAllowlistCancel(change)

    expect(findCancelRow([mockActiveAllowlist(), change, cancel], change)).toBe(cancel)
  })

  it('should, when the cancel of the change executed and is not served yet, find its row', () => {
    const change = withChangeRoot(mockAllowlistChangePending())
    const executed = { ...mockAllowlistCancel(change), status: 'activating' as const }

    expect(findCancelRow([change, executed], change)).toBe(executed)
  })

  it('should, when the only cancel is queued for another change, find none', () => {
    const change = withChangeRoot(mockAllowlistChangePending())
    const otherChange = withChangeRoot(mockAllowlistRemovalScheduled())

    expect(findCancelRow([change, otherChange, mockAllowlistCancel(otherChange)], change)).toBeUndefined()
  })

  it('should, when asked for the cancel of a cancel row, find none', () => {
    const change = withChangeRoot(mockAllowlistChangePending())
    const cancel = mockAllowlistCancel(change)

    expect(findCancelRow([change, cancel], cancel)).toBeUndefined()
  })

  it('should, when a row that is no cancel has the id of the cancel row, not take it for the cancel', () => {
    const change = withChangeRoot(mockAllowlistChangePending())
    const sameId = mockProcessingAllowlist({ id: toAllowlistCancelId(change.id), step: 'apply' })

    expect(findCancelRow([change, sameId], change)).toBeUndefined()
  })
})

describe('findCancelledChange', () => {
  it('should, when the change that the cancel stops is listed, find its row', () => {
    const live = mockActiveAllowlist()
    const change = withChangeRoot(mockAllowlistChangePending())
    const cancel = mockAllowlistCancel(change)

    expect(findCancelledChange([live, change, cancel], cancel)).toBe(change)
  })

  it('should, when the cancel stops a change whose apply is queued, find the row of the apply', () => {
    const queuedApply = withChangeRoot(mockPendingAllowlist({ operation: 'update', step: 'apply' }))
    const cancel = mockAllowlistCancel(queuedApply)

    expect(findCancelledChange([queuedApply, cancel], cancel)).toBe(queuedApply)
  })

  it('should, once the row of the change has left the table, find none', () => {
    const cancel = mockAllowlistCancel(withChangeRoot(mockAllowlistChangePending()))

    expect(findCancelledChange([mockActiveAllowlist(), cancel], cancel)).toBeUndefined()
  })

  it('should, when asked for the change of a row that is no cancel, find none', () => {
    const change = withChangeRoot(mockAllowlistChangePending())

    expect(findCancelledChange([change, mockAllowlistCancel(change)], change)).toBeUndefined()
  })
})
