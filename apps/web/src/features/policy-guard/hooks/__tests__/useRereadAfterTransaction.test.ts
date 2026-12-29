import type { ExtendedSafeInfo } from '@safe-global/store/slices/SafeInfo/types'
import { POLLING_INTERVAL } from '@/config/constants'
import * as useSafeInfo from '@/hooks/useSafeInfo'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { act, renderHook } from '@/tests/test-utils'
import { useRereadAfterTransaction } from '../useRereadAfterTransaction'

const SECOND = 1000
const MINUTE = 60 * SECOND

const historyTag = (msAgo: number) => String(Math.floor((Date.now() - msAgo) / SECOND))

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

  it('should, when the last transaction is recent, read again exactly once', () => {
    const refetch = jest.fn()
    openSafe(
      extendedSafeInfoBuilder()
        .with({ txHistoryTag: historyTag(10 * SECOND) })
        .build(),
    )

    renderHook(() => useRereadAfterTransaction(true, refetch))
    waitPollingIntervals(3)

    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['is older than five minutes', () => historyTag(6 * MINUTE)],
    ['does not exist', () => null],
  ])('should, when the last transaction %s, not read again', (_, getTxHistoryTag) => {
    const refetch = jest.fn()
    openSafe(extendedSafeInfoBuilder().with({ txHistoryTag: getTxHistoryTag() }).build())

    renderHook(() => useRereadAfterTransaction(true, refetch))
    waitPollingIntervals(3)

    expect(refetch).not.toHaveBeenCalled()
  })

  it('should, when another transaction executes, read again for that one too', () => {
    const refetch = jest.fn()
    const safe = extendedSafeInfoBuilder()
      .with({ txHistoryTag: historyTag(10 * SECOND) })
      .build()
    openSafe(safe)
    const { rerender } = renderHook(() => useRereadAfterTransaction(true, refetch))
    waitPollingIntervals(2)

    openSafe({ ...safe, txHistoryTag: historyTag(0) })
    rerender()
    waitPollingIntervals(2)

    expect(refetch).toHaveBeenCalledTimes(2)
  })

  it('should, when the first read has no result, not read again', () => {
    const refetch = jest.fn()
    openSafe(
      extendedSafeInfoBuilder()
        .with({ txHistoryTag: historyTag(10 * SECOND) })
        .build(),
    )

    renderHook(() => useRereadAfterTransaction(false, refetch))
    waitPollingIntervals(3)

    expect(refetch).not.toHaveBeenCalled()
  })
})
