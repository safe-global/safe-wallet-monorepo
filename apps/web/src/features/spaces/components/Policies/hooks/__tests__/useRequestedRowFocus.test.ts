import { act, renderHook } from '@/tests/test-utils'
import { mockActiveAllowlist, mockPendingAllowlist } from '../../../../public/utils/allowlistPolicies'
import { focusRequestedRow, useOpenRequestedRow } from '../useRequestedRowFocus'

describe('useOpenRequestedRow', () => {
  const request = mockPendingAllowlist({ id: '0xrequest', step: 'request' })
  const policies = [mockActiveAllowlist(), request]

  it('should, once the flow closes, open the row of the request just signed', () => {
    const open = jest.fn()
    const { rerender } = renderHook(({ isFlowOpen }) => useOpenRequestedRow(policies, isFlowOpen, open), {
      initialProps: { isFlowOpen: true },
    })

    act(() => focusRequestedRow(request.id))
    expect(open).not.toHaveBeenCalled()

    rerender({ isFlowOpen: false })

    expect(open).toHaveBeenCalledWith(request)
  })

  it('should wait for the row to be listed before opening it, and open it once', () => {
    const open = jest.fn()
    const { rerender } = renderHook(({ listed }) => useOpenRequestedRow(listed, false, open), {
      initialProps: { listed: [mockActiveAllowlist()] as typeof policies },
    })

    act(() => focusRequestedRow(request.id))
    expect(open).not.toHaveBeenCalled()

    rerender({ listed: policies })
    rerender({ listed: [...policies] })

    expect(open).toHaveBeenCalledTimes(1)
    expect(open).toHaveBeenCalledWith(request)
  })
})
