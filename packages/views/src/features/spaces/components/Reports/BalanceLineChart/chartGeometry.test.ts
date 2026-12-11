import {
  toReportChart,
  type ChartInput,
} from '@safe-global/views/features/spaces/components/Reports/BalanceLineChart/chartGeometry'

const point = (id: string, amount: number): ChartInput => ({
  id,
  label: id,
  tooltipTitle: id,
  value: String(amount),
  isCurrent: false,
  amount,
})

describe('toReportChart', () => {
  it('puts the highest total at the top of the plot and the lowest at the bottom', () => {
    const chart = toReportChart([point('low', 100), point('high', 300), point('middle', 200)])

    expect(chart.points.map((p) => p.dotTop)).toEqual(['88.10%', '16.67%', '52.38%'])
  })

  it('draws equal totals as a flat line through the middle', () => {
    const chart = toReportChart([point('a', 50), point('b', 50)])

    expect(chart.points.map((p) => p.dotTop)).toEqual(['52.38%', '52.38%'])
    expect(chart.linePath).toBe('M50,44.0 C100,44.0 100,44.0 150,44.0')
  })

  it('gives each point one column of the view box', () => {
    const chart = toReportChart([point('a', 1), point('b', 2), point('c', 3)])

    expect(chart.viewBox).toBe('0 0 300 84')
  })

  it('closes the area under the line at the bottom of the plot', () => {
    const chart = toReportChart([point('a', 1), point('b', 2)])

    expect(chart.areaPath).toBe(`${chart.linePath} L150,84 L50,84 Z`)
  })

  it('keeps the point fields the view shows and drops the amount', () => {
    const chart = toReportChart([{ ...point('now', 7), isCurrent: true }])

    expect(chart.points[0]).toEqual({
      id: 'now',
      label: 'now',
      tooltipTitle: 'now',
      value: '7',
      isCurrent: true,
      dotTop: '52.38%',
    })
  })

  it('returns an empty chart for no points', () => {
    const chart = toReportChart([])

    expect(chart).toEqual({ viewBox: '0 0 100 84', linePath: '', areaPath: '', points: [] })
  })
})
