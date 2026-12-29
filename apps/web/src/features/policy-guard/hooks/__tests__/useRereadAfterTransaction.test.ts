import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { POLLING_INTERVAL } from '@/config/constants'
import { act, fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import type { GuardSlotsArgs } from '../../store/guardSlotsApi'
import { useRereadAfterTransaction } from '../useRereadAfterTransaction'

const SECOND = 1000
const MINUTE = 60 * SECOND
const GUARD_SLOTS = { txGuard: ZERO_ADDRESS, moduleGuard: ZERO_ADDRESS }

const historyTag = (msAgo: number) => String(Math.floor((Date.now() - msAgo) / SECOND))

const buildArgs = (overrides: Partial<GuardSlotsArgs>): GuardSlotsArgs => ({
  chainId: '1',
  safeAddress: fakerChecksummedAddress(),
  txHistoryTag: historyTag(10 * SECOND),
  ...overrides,
})

type Read = { currentData?: typeof GUARD_SLOTS; error?: Error }

const setup = (initialArgs: GuardSlotsArgs, initialRead: Read = { currentData: GUARD_SLOTS }) => {
  const refetch = jest.fn()
  const { rerender } = renderHook(
    ({ args, read }: { args: GuardSlotsArgs; read: Read }) => useRereadAfterTransaction(args, { ...read, refetch }),
    { initialProps: { args: initialArgs, read: initialRead } },
  )
  return { refetch, rerender }
}

const waitPollingIntervals = (count: number) => {
  for (let i = 0; i < count; i++) {
    act(() => jest.advanceTimersByTime(POLLING_INTERVAL))
  }
}

describe('useRereadAfterTransaction', () => {
  beforeEach(() => jest.useFakeTimers({ advanceTimers: false }))

  it('should, when the last transaction is four minutes old, read again exactly once', () => {
    const { refetch } = setup(buildArgs({ txHistoryTag: historyTag(4 * MINUTE) }))

    waitPollingIntervals(3)

    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['is older than five minutes', () => historyTag(6 * MINUTE)],
    ['does not exist', () => ''],
  ])('should, when the last transaction %s, not read again', (_, getTxHistoryTag) => {
    const { refetch } = setup(buildArgs({ txHistoryTag: getTxHistoryTag() }))

    waitPollingIntervals(3)

    expect(refetch).not.toHaveBeenCalled()
  })

  it.each([
    ['another transaction executes', () => ({ txHistoryTag: historyTag(0) })],
    ['the user opens the same Safe on another chain', () => ({ chainId: '137' })],
    ['the user changes the custom RPC', () => ({ customRpc: 'https://custom.rpc' })],
  ])('should, when %s, read again for that too', (_, getChange) => {
    const args = buildArgs({})
    const { refetch, rerender } = setup(args)
    waitPollingIntervals(2)

    rerender({ args: { ...args, ...getChange() }, read: { currentData: GUARD_SLOTS } })
    waitPollingIntervals(2)

    expect(refetch).toHaveBeenCalledTimes(2)
  })

  it('should, when the second read fails, try again at most twice', () => {
    const args = buildArgs({})
    const { refetch, rerender } = setup(args)
    waitPollingIntervals(1)

    rerender({ args, read: { currentData: GUARD_SLOTS, error: new Error('The RPC did not answer') } })
    waitPollingIntervals(5)

    expect(refetch).toHaveBeenCalledTimes(3)
  })

  it('should, when the first read has no result, not read again', () => {
    const { refetch } = setup(buildArgs({}), {})

    waitPollingIntervals(3)

    expect(refetch).not.toHaveBeenCalled()
  })
})
