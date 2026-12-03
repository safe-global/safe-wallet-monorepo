import { act, renderHook } from '@/tests/test-utils'

import { DEFAULT_SCENARIO, type ReportsScenario } from '../reportScenario'
import { SAMPLE_MIXED_CURRENCY_HISTORY } from '../sampleData'
import { useReport } from './useReport'

const render = (overrides: Partial<ReportsScenario> = {}) =>
  renderHook(() => useReport({ ...DEFAULT_SCENARIO, ...overrides }))

describe('useReport', () => {
  it('offers the plan action to an admin when the trial ends this month', () => {
    const { result } = render({ plan: 'trialEnding' })

    expect(result.current.planNotice).toEqual({
      title: 'Your trial ends on 31 December 2026.',
      description: 'Reports are part of Safe Pro.',
      actionLabel: 'Choose a plan',
    })
  })

  it('tells a member to ask an admin when the trial ends this month', () => {
    const { result } = render({ plan: 'trialEnding', isAdmin: false })

    expect(result.current.planNotice?.actionLabel).toBeUndefined()
    expect(result.current.planNotice?.description).toContain('Ask an admin')
  })

  it.each([
    [{ plan: 'locked' }, 'locked'],
    [{ hasSafeAccounts: false }, 'empty'],
    [{ load: 'loading' }, 'loading'],
    [{ load: 'failed' }, 'failed'],
  ] as const)('shows the %o state', (overrides, status) => {
    expect(render(overrides).result.current.status).toBe(status)
  })

  it('loads the report after a failed load is retried', () => {
    const { result } = render({ load: 'failed' })

    act(() => result.current.onReload())

    expect(result.current.status).toBe('ready')
  })

  it('clears the unread notice and restores the full total after a retry', () => {
    const { result } = render({ hasUnreadSafeAccount: true })
    const incompleteTotal = result.current.total

    act(() => result.current.onRetryUnread())

    expect(result.current.unreadNotice).toBeUndefined()
    expect(result.current.total).not.toBe(incompleteTotal)
  })

  it('shows the Workspace currency and a lock note when past month ends keep another one', () => {
    const { result } = render({ currencyHistory: SAMPLE_MIXED_CURRENCY_HISTORY })

    expect(result.current.currency).toBe('EUR')
    expect(result.current.total).toMatch(/^€/)
    expect(result.current.lockNote).toBe('Past month ends keep the currency they were captured in.')
  })

  it('shows no lock note when every row is in the Workspace currency', () => {
    expect(render().result.current.lockNote).toBeUndefined()
  })
})
