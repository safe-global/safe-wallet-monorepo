import type { ReportSummaryDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { ReportChart } from '@safe-global/views/features/spaces/components/Reports/types'
import { toReportChart } from '@safe-global/views/features/spaces/components/Reports/BalanceLineChart/chartGeometry'
import { formatMoney } from './money'
import { NOW, periodLabel, periodShortLabel } from './reportRows'

export const EMPTY_CHART: ReportChart = toReportChart([])

/** The month ends, oldest first, then Now. A period without a total yet has no point. */
export const toChart = (now: ReportSummaryDto, periods: ReportSummaryDto[]): ReportChart =>
  toReportChart(
    [...periods]
      .reverse()
      .concat(now)
      .flatMap((summary) =>
        summary.total === null
          ? []
          : [
              {
                id: summary.period,
                label: periodShortLabel(summary.period),
                tooltipTitle: periodLabel(summary.period),
                value: formatMoney(summary.total, summary.fiatCode),
                isCurrent: summary.period === NOW,
                // Only places the dot on the plot; values shown are formatted from the decimal string
                amount: Number(summary.total),
              },
            ],
      ),
  )
