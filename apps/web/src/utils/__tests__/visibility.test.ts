import { scheduleWhileVisible } from '../visibility'

const setVisibility = (state: 'visible' | 'hidden') => {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('scheduleWhileVisible', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: false })
    setVisibility('visible')
  })

  afterEach(() => {
    setVisibility('visible')
  })

  it('runs the callback after the delay while visible', () => {
    const onTimeout = vi.fn()
    scheduleWhileVisible(1_000, onTimeout)

    vi.advanceTimersByTime(999)
    expect(onTimeout).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(onTimeout).toHaveBeenCalledTimes(1)
  })

  it('does not run while the tab is hidden, then runs once it is visible again', () => {
    const onTimeout = vi.fn()
    scheduleWhileVisible(1_000, onTimeout)

    setVisibility('hidden')
    vi.advanceTimersByTime(10_000)
    expect(onTimeout).not.toHaveBeenCalled()

    setVisibility('visible')
    vi.advanceTimersByTime(1_000)
    expect(onTimeout).toHaveBeenCalledTimes(1)
  })

  it('restarts the countdown from scratch each time the tab becomes visible', () => {
    const onTimeout = vi.fn()
    scheduleWhileVisible(1_000, onTimeout)

    // Almost there, then hide before it fires.
    vi.advanceTimersByTime(900)
    setVisibility('hidden')
    vi.advanceTimersByTime(10_000)
    expect(onTimeout).not.toHaveBeenCalled()

    // Returning resets the full delay — 900ms of prior progress is discarded.
    setVisibility('visible')
    vi.advanceTimersByTime(999)
    expect(onTimeout).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onTimeout).toHaveBeenCalledTimes(1)
  })

  it('cleanup cancels the timer and stops listening', () => {
    const onTimeout = vi.fn()
    const cleanup = scheduleWhileVisible(1_000, onTimeout)

    cleanup()
    vi.advanceTimersByTime(10_000)
    // A visibility change after cleanup must not re-arm.
    setVisibility('hidden')
    setVisibility('visible')
    vi.advanceTimersByTime(10_000)

    expect(onTimeout).not.toHaveBeenCalled()
  })
})
