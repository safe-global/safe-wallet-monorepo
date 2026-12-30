import { renderHook } from '@testing-library/react-native'
import { useWcReviewAbandon } from '../useWcReviewAbandon'
import { markReviewAbandoned } from '../../store/walletKitSlice'

const HASH = '0xabc'
// Capture usePreventRemove's args so the test can drive the back-out callback.
let mockPreventArg: boolean | undefined
let mockPreventCb: ((options: { repeat: () => void }) => void) | undefined
vi.mock('expo-router/react-navigation', () => ({
  usePreventRemove: (prevent: boolean, cb: (options: { repeat: () => void }) => void) => {
    mockPreventArg = prevent
    mockPreventCb = cb
  },
}))

const mockDispatch = vi.fn()
let mockOutstanding: unknown
vi.mock('@/src/store/hooks', () => ({
  useAppDispatch: () => mockDispatch,
  useAppSelector: (selector: (state: unknown) => unknown) => selector({}),
}))
vi.mock('../../store/walletKitSlice', async () => ({
  ...(await vi.importActual('../../store/walletKitSlice')),
  selectOutstandingRequestByHash: () => mockOutstanding,
}))

beforeEach(() => {
  vi.clearAllMocks()
  mockPreventArg = undefined
  mockPreventCb = undefined
  mockOutstanding = undefined
})

describe('useWcReviewAbandon', () => {
  it('arms the intercept while an outstanding WC request exists', () => {
    mockOutstanding = { topic: 't', id: 1 }
    renderHook(() => useWcReviewAbandon(HASH))
    expect(mockPreventArg).toBe(true)
  })

  it('does not arm the intercept for a non-WC tx (no outstanding request)', () => {
    mockOutstanding = undefined
    renderHook(() => useWcReviewAbandon(HASH))
    expect(mockPreventArg).toBe(false)
  })

  it('dispatches markReviewAbandoned and repeats the blocked navigation on back-out', () => {
    mockOutstanding = { topic: 't', id: 1 }
    renderHook(() => useWcReviewAbandon(HASH))
    const repeat = vi.fn()

    mockPreventCb?.({ repeat })

    expect(mockDispatch).toHaveBeenCalledWith(markReviewAbandoned({ safeTxHash: HASH }))
    expect(repeat).toHaveBeenCalledTimes(1)
  })
})
