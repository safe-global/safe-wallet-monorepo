import { toast } from 'sonner'

import { act, renderHook } from '@/tests/test-utils'

import { buildSnapshot, reportPoints } from '../reportSnapshots'
import { SAMPLE_DEFAULT_CURRENCY, SAMPLE_SAFES, SAMPLE_TODAY } from '../sampleData'
import { useReportExport } from './useReportExport'

jest.mock('sonner', () => ({ toast: jest.fn() }))

const snapshots = reportPoints(SAMPLE_TODAY, 6).map((point) =>
  buildSnapshot(point, SAMPLE_SAFES, SAMPLE_DEFAULT_CURRENCY),
)
const NOVEMBER = '2026-11'
const PREPARE_MS = 900

describe('useReportExport', () => {
  it('marks the row as preparing until the statement is ready', () => {
    const { result } = renderHook(() => useReportExport({ exportOutcome: 'ready' }, snapshots))

    act(() => result.current.onExport(NOVEMBER))

    expect(result.current.exportingRowId).toBe(NOVEMBER)
    expect(result.current.statement).toBeUndefined()
  })

  it('opens the statement of the exported month', () => {
    const { result } = renderHook(() => useReportExport({ exportOutcome: 'ready' }, snapshots))

    act(() => result.current.onExport(NOVEMBER))
    act(() => jest.advanceTimersByTime(PREPARE_MS))

    expect(result.current.exportingRowId).toBeUndefined()
    expect(result.current.statement?.fileName).toBe('safe-balances_acme-treasury_2026-11-30.csv')
  })

  it.each([
    ['failed', 'Export failed. Nothing was downloaded. Try again.'],
    ['limitReached', 'You reached the export limit. Try again in 10 minutes.'],
  ] as const)('shows an error and no statement when the export is %s', (exportOutcome, error) => {
    const { result } = renderHook(() => useReportExport({ exportOutcome }, snapshots))

    act(() => result.current.onExport(NOVEMBER))
    act(() => jest.advanceTimersByTime(PREPARE_MS))

    expect(result.current.exportError).toBe(error)
    expect(result.current.statement).toBeUndefined()
  })

  it('keeps a row preparing when the story starts it that way', () => {
    const { result } = renderHook(() =>
      useReportExport({ exportOutcome: 'ready', exportingRowId: NOVEMBER }, snapshots),
    )

    act(() => jest.advanceTimersByTime(PREPARE_MS))

    expect(result.current.exportingRowId).toBe(NOVEMBER)
  })

  it('confirms the download in a toast', () => {
    URL.createObjectURL = jest.fn(() => 'blob:report')
    URL.revokeObjectURL = jest.fn()
    const { result } = renderHook(() => useReportExport({ exportOutcome: 'ready' }, snapshots))
    act(() => result.current.onExport(NOVEMBER))
    act(() => jest.advanceTimersByTime(PREPARE_MS))

    act(() => result.current.onDownload())

    expect(toast).toHaveBeenCalledWith('safe-balances_acme-treasury_2026-11-30.csv downloaded')
  })
})
