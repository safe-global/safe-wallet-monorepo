import type { ReportSummaryDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { toChart } from './reportChart'

const summary = (period: string, total: string | null, fiatCode = 'USD'): ReportSummaryDto => ({
  period,
  periodEnd: null,
  state: 'complete',
  fiatCode,
  total,
  safeCount: 1,
  capturedAt: '2026-12-01T00:00:00Z',
  closedAt: null,
  previousPeriod: null,
  change: null,
})

describe('toChart', () => {
  it('runs from the oldest month end to Now', () => {
    const chart = toChart(summary('now', '300'), [summary('2026-11', '200'), summary('2026-10', '100')])

    expect(chart.points.map((point) => [point.label, point.value, point.isCurrent])).toEqual([
      ['Oct', '$100.00', false],
      ['Nov', '$200.00', false],
      ['Now', '$300.00', true],
    ])
  })

  it('leaves out a period without a total', () => {
    const chart = toChart(summary('now', null), [summary('2026-11', '200')])

    expect(chart.points.map((point) => point.id)).toEqual(['2026-11'])
  })

  it('leaves out the month ends captured in another currency than Now', () => {
    const chart = toChart(summary('now', '300', 'EUR'), [
      summary('2026-11', '200', 'EUR'),
      summary('2026-10', '100', 'USD'),
    ])

    expect(chart.points.map((point) => point.id)).toEqual(['2026-11', 'now'])
  })
})
