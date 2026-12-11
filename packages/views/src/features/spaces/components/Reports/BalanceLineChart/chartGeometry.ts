import type { ReportChart, ReportChartPoint } from '@safe-global/views/features/spaces/components/Reports/types'

const PLOT_HEIGHT = 84
const PLOT_COLUMN = 100
const TOP_INSET = 14
const BOTTOM_INSET = 10

export type ChartInput = Omit<ReportChartPoint, 'dotTop'> & {
  /** The height of the dot: the total as a plain number. */
  amount: number
}

const plotY = (amount: number, low: number, high: number): number => {
  const share = high === low ? 0.5 : (amount - low) / (high - low)
  return PLOT_HEIGHT - BOTTOM_INSET - share * (PLOT_HEIGHT - TOP_INSET - BOTTOM_INSET)
}

const curveThrough = (xs: number[], ys: string[]): string =>
  xs
    .map((x, index) =>
      index === 0
        ? `M${x},${ys[0]}`
        : `C${xs[index - 1] + PLOT_COLUMN / 2},${ys[index - 1]} ${x - PLOT_COLUMN / 2},${ys[index]} ${x},${ys[index]}`,
    )
    .join(' ')

/** Lays out the points oldest first, left to right, as one smooth line with a filled area under it. */
export const toReportChart = (inputs: ChartInput[]): ReportChart => {
  const amounts = inputs.map((input) => input.amount)
  const high = Math.max(...amounts)
  const low = Math.min(...amounts)
  const ys = amounts.map((amount) => plotY(amount, low, high))
  const xs = inputs.map((_, index) => (index + 0.5) * PLOT_COLUMN)
  const linePath = curveThrough(
    xs,
    ys.map((y) => y.toFixed(1)),
  )

  return {
    viewBox: `0 0 ${Math.max(inputs.length, 1) * PLOT_COLUMN} ${PLOT_HEIGHT}`,
    linePath,
    areaPath: inputs.length ? `${linePath} L${xs.at(-1)},${PLOT_HEIGHT} L${xs[0]},${PLOT_HEIGHT} Z` : '',
    points: inputs.map((input, index) => ({
      id: input.id,
      label: input.label,
      tooltipTitle: input.tooltipTitle,
      value: input.value,
      isCurrent: input.isCurrent,
      dotTop: `${((ys[index] / PLOT_HEIGHT) * 100).toFixed(2)}%`,
    })),
  }
}
