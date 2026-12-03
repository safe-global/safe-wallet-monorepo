import { act, renderHook } from '@/tests/test-utils'

import { DEFAULT_SCENARIO } from '../reportScenario'
import { useReportNavigation } from './useReportNavigation'

const render = (overrides: Partial<typeof DEFAULT_SCENARIO> = {}) =>
  renderHook(() => useReportNavigation({ ...DEFAULT_SCENARIO, ...overrides }))

describe('useReportNavigation', () => {
  it('opens a row and closes it on a second click', () => {
    const { result } = render({ openRowId: undefined })

    act(() => result.current.onToggleRow('2026-11'))
    expect(result.current.openRowId).toBe('2026-11')

    act(() => result.current.onToggleRow('2026-11'))
    expect(result.current.openRowId).toBeUndefined()
  })

  it('opens the row of a chart point', () => {
    const { result } = render({ openRowId: undefined })

    act(() => result.current.onSelectPoint('2026-09'))

    expect(result.current.openRowId).toBe('2026-09')
  })

  it('keeps a network list open when the breakdown view changes', () => {
    const { result } = render({ openSafeLineIds: [] })

    act(() => result.current.onToggleSafeLine('2026-11|0xabc'))
    act(() => result.current.onBreakdownViewChange('asset'))
    act(() => result.current.onBreakdownViewChange('safeAccount'))

    expect(result.current.openSafeLineIds).toEqual(['2026-11|0xabc'])
  })

  it('opens the loading row so its breakdown skeleton shows', () => {
    const { result } = render({ openRowId: undefined, loadingRowId: '2026-11' })

    expect(result.current.openRowId).toBe('2026-11')
    expect(result.current.loadingRowId).toBe('2026-11')
  })
})
