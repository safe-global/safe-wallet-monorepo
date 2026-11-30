import { act, renderHook } from '@/tests/test-utils'

import { SAMPLE_CURRENCIES, SAMPLE_DEFAULT_CURRENCY } from '../sampleData'
import { useReport } from './useReport'

const USD = SAMPLE_DEFAULT_CURRENCY
const EUR = SAMPLE_CURRENCIES[1]

describe('useReport', () => {
  it('offers the plan action to an admin when the trial is ending', () => {
    const { result } = renderHook(() => useReport('trialEnding', true, USD))

    expect(result.current.planNotice?.actionLabel).toBe('Choose a plan')
  })

  it('tells a member to ask an admin when the trial is ending', () => {
    const { result } = renderHook(() => useReport('trialEnding', false, USD))

    expect(result.current.planNotice?.actionLabel).toBeUndefined()
    expect(result.current.planNotice?.description).toContain('Ask an admin')
  })

  it('replaces the report with a locked message when the Workspace is locked', () => {
    const { result } = renderHook(() => useReport('locked', true, USD))

    expect(result.current.unavailable?.title).toBe('This Workspace is locked')
  })

  it('clears the unread notice and restores the full total after a retry', () => {
    const { result } = renderHook(() => useReport('unreadableSafe', true, USD))
    const incompleteTotal = result.current.total

    act(() => result.current.onRetry())

    expect(result.current.unreadNotice).toBeUndefined()
    expect(result.current.total).not.toBe(incompleteTotal)
  })

  it('shows the total in the selected currency', () => {
    const { result } = renderHook(() => useReport('active', true, EUR))

    expect(result.current.total).toMatch(/^€/)
  })
})
