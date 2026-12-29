import { POLLING_INTERVAL } from '@/config/constants'
import * as useSafeInfo from '@/hooks/useSafeInfo'
import type { ExtendedSafeInfo } from '@safe-global/store/slices/SafeInfo/types'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { act, renderHook } from '@/tests/test-utils'
import { useRereadAfterTransaction } from '../useRereadAfterTransaction'

const buildSafe = (txHistoryTag: string) => extendedSafeInfoBuilder().with({ txHistoryTag }).build()

const openSafe = (safe: ExtendedSafeInfo) =>
  jest.spyOn(useSafeInfo, 'default').mockReturnValue({
    safe,
    safeAddress: safe.address.value,
    safeLoaded: true,
    safeLoading: false,
    safeError: undefined,
  })

const waitPollingIntervals = (count: number) => {
  for (let i = 0; i < count; i++) {
    act(() => jest.advanceTimersByTime(POLLING_INTERVAL))
  }
}

describe('useRereadAfterTransaction', () => {
  beforeEach(() => {
    jest.restoreAllMocks()
    jest.useFakeTimers({ advanceTimers: false })
  })

  it('should, when no new transaction executes, not read again', () => {
    const refetch = jest.fn()
    openSafe(buildSafe('1'))

    renderHook(() => useRereadAfterTransaction(true, refetch))
    waitPollingIntervals(3)

    expect(refetch).not.toHaveBeenCalled()
  })

  it('should, when a new transaction executes, read again exactly once', () => {
    const refetch = jest.fn()
    const safe = buildSafe('1')
    openSafe(safe)
    const { rerender } = renderHook(() => useRereadAfterTransaction(true, refetch))

    openSafe({ ...safe, txHistoryTag: '2' })
    rerender()
    waitPollingIntervals(3)

    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('should, when a second transaction executes, read again for that one too', () => {
    const refetch = jest.fn()
    const safe = buildSafe('1')
    openSafe(safe)
    const { rerender } = renderHook(() => useRereadAfterTransaction(true, refetch))

    openSafe({ ...safe, txHistoryTag: '2' })
    rerender()
    waitPollingIntervals(2)
    openSafe({ ...safe, txHistoryTag: '3' })
    rerender()
    waitPollingIntervals(2)

    expect(refetch).toHaveBeenCalledTimes(2)
  })

  it('should, when the first read after a transaction has no result, not read again', () => {
    const refetch = jest.fn()
    const safe = buildSafe('1')
    openSafe(safe)
    const { rerender } = renderHook(() => useRereadAfterTransaction(false, refetch))

    openSafe({ ...safe, txHistoryTag: '2' })
    rerender()
    waitPollingIntervals(3)

    expect(refetch).not.toHaveBeenCalled()
  })

  it('should, when the user opens another Safe, not read again', () => {
    const refetch = jest.fn()
    openSafe(buildSafe('1'))
    const { rerender } = renderHook(() => useRereadAfterTransaction(true, refetch))

    openSafe(buildSafe('2'))
    rerender()
    waitPollingIntervals(3)

    expect(refetch).not.toHaveBeenCalled()
  })
})
