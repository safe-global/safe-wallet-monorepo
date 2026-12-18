import { faker } from '@faker-js/faker'
import type { Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import { act, renderHook } from '@/tests/test-utils'
import {
  asAllowlistChangeRow,
  mockActiveAllowlist,
  mockAllowlistCancel,
  mockPendingAllowlist,
  mockProcessingAllowlist,
} from '../../../../public/utils/allowlistPolicies'
import { _findRowOfTransaction, useOpenRowAfterTx } from '../useOpenRowAfterTx'

const hash = () => faker.string.hexadecimal({ length: 64, casing: 'lower' })
const txIdOf = (safeTxHash: string) => `multisig_${faker.finance.ethereumAddress()}_${safeTxHash}`

const renderOpenRowAfterTx = (policies: Policy[]) => {
  const close = jest.fn()
  const open = jest.fn()
  const view = renderHook(({ listed, isOpen }) => useOpenRowAfterTx(listed, { isOpen, close, open }), {
    initialProps: { listed: policies, isOpen: false },
  })
  return { ...view, close, open }
}

describe('_findRowOfTransaction', () => {
  it('returns the queued row that carries the hash', () => {
    const safeTxHash = hash()
    const row = mockPendingAllowlist({ safeTxHash })

    expect(_findRowOfTransaction([mockActiveAllowlist(), row], safeTxHash)).toBe(row)
  })

  it('returns the row of a requested edit, not the row of the rules in force on the same Safe', () => {
    const safeTxHash = hash()
    const live = mockActiveAllowlist()
    const edit = asAllowlistChangeRow(live, mockPendingAllowlist({ operation: 'update', step: 'request', safeTxHash }))

    expect(_findRowOfTransaction([live, edit], safeTxHash)).toBe(edit)
  })

  it('returns the cancel row for the hash of the cancel, not the row of the change it stops', () => {
    const safeTxHash = hash()
    const change = asAllowlistChangeRow(mockActiveAllowlist(), mockPendingAllowlist({ step: 'apply' }))
    const cancel = mockAllowlistCancel(change, { safeTxHash })

    expect(_findRowOfTransaction([change, cancel], safeTxHash)).toBe(cancel)
  })

  it('returns the row of a transaction that already executed', () => {
    const safeTxHash = hash()
    const processing = mockProcessingAllowlist({ safeTxHash })

    expect(_findRowOfTransaction([processing], safeTxHash)).toBe(processing)
  })

  it('returns nothing when no row carries the hash', () => {
    expect(_findRowOfTransaction([mockActiveAllowlist(), mockPendingAllowlist()], hash())).toBeUndefined()
  })
})

describe('useOpenRowAfterTx', () => {
  it('closes the open panel when a transaction is submitted', () => {
    const { result, close } = renderOpenRowAfterTx([mockActiveAllowlist()])

    act(() => result.current({ txId: txIdOf(hash()) }))

    expect(close).toHaveBeenCalledTimes(1)
  })

  it('opens no row while the table does not list the transaction', () => {
    const { result, open } = renderOpenRowAfterTx([mockActiveAllowlist()])

    act(() => result.current({ txId: txIdOf(hash()) }))

    expect(open).not.toHaveBeenCalled()
  })

  it('opens the row of the transaction once the table lists it', () => {
    const safeTxHash = hash()
    const live = mockActiveAllowlist()
    const row = mockPendingAllowlist({ safeTxHash })
    const { result, rerender, open } = renderOpenRowAfterTx([live])
    act(() => result.current({ txId: txIdOf(safeTxHash) }))

    rerender({ isOpen: false, listed: [live, row] })

    expect(open).toHaveBeenCalledTimes(1)
    expect(open).toHaveBeenCalledWith(row)
  })

  it('opens the row at once when the table already lists the transaction', () => {
    const safeTxHash = hash()
    const row = mockPendingAllowlist({ safeTxHash })
    const { result, open } = renderOpenRowAfterTx([row])

    act(() => result.current({ txId: txIdOf(safeTxHash), isExecuted: true }))

    expect(open).toHaveBeenCalledWith(row)
  })

  it('opens the row only once, when the table is refetched after it opened', () => {
    const safeTxHash = hash()
    const row = mockPendingAllowlist({ safeTxHash })
    const { result, rerender, open } = renderOpenRowAfterTx([])
    act(() => result.current({ txId: txIdOf(safeTxHash) }))
    rerender({ isOpen: false, listed: [row] })

    rerender({ isOpen: false, listed: [{ ...row, confirmationsSubmitted: row.confirmationsRequired }] })

    expect(open).toHaveBeenCalledTimes(1)
  })

  it('opens no row that does not carry the hash of the transaction', () => {
    const live = mockActiveAllowlist()
    const { result, rerender, open } = renderOpenRowAfterTx([live])
    act(() => result.current({ txId: txIdOf(hash()) }))

    rerender({ isOpen: false, listed: [live, mockPendingAllowlist({ safeTxHash: hash() })] })

    expect(open).not.toHaveBeenCalled()
  })

  it('waits for the latest transaction when a second one is submitted before the first is listed', () => {
    const first = mockPendingAllowlist({ id: 'first', safeTxHash: hash() })
    const second = mockPendingAllowlist({ id: 'second', safeTxHash: hash() })
    const { result, rerender, open } = renderOpenRowAfterTx([])
    act(() => result.current({ txId: txIdOf(first.safeTxHash) }))
    act(() => result.current({ txId: txIdOf(second.safeTxHash) }))

    rerender({ isOpen: false, listed: [first, second] })

    expect(open).toHaveBeenCalledTimes(1)
    expect(open).toHaveBeenCalledWith(second)
  })

  it('opens no row when another panel was opened before the table lists the transaction', () => {
    const safeTxHash = hash()
    const row = mockPendingAllowlist({ safeTxHash })
    const { result, rerender, open } = renderOpenRowAfterTx([])
    act(() => result.current({ txId: txIdOf(safeTxHash) }))
    rerender({ isOpen: true, listed: [] })

    rerender({ isOpen: true, listed: [row] })

    expect(open).not.toHaveBeenCalled()
  })

  it('opens no row after the panel that was opened meanwhile is closed again', () => {
    const safeTxHash = hash()
    const row = mockPendingAllowlist({ safeTxHash })
    const { result, rerender, open } = renderOpenRowAfterTx([])
    act(() => result.current({ txId: txIdOf(safeTxHash) }))
    rerender({ isOpen: true, listed: [] })
    rerender({ isOpen: false, listed: [] })

    rerender({ isOpen: false, listed: [row] })

    expect(open).not.toHaveBeenCalled()
  })

  it.each([
    ['no arguments', undefined],
    ['no transaction id', { isExecuted: true }],
    ['a module transaction id', { txId: `module_${faker.finance.ethereumAddress()}_i${hash()}` }],
  ])('should, when the submit has %s, leave the open panel as it is', (_, submitted) => {
    const row = mockPendingAllowlist()
    const { result, rerender, close, open } = renderOpenRowAfterTx([row])

    act(() => result.current(submitted))
    rerender({ isOpen: false, listed: [{ ...row }] })

    expect(close).not.toHaveBeenCalled()
    expect(open).not.toHaveBeenCalled()
  })
})
