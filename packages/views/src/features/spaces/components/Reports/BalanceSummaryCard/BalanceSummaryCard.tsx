import type { ReactElement } from 'react'

import { Typography } from '@safe-global/views/components/ui/typography'

import { BalanceLineChart } from '@safe-global/views/features/spaces/components/Reports/BalanceLineChart/BalanceLineChart'
import { CopyValueButton } from '@safe-global/views/features/spaces/components/Reports/CopyValueButton/CopyValueButton'
import type { ReportChart } from '@safe-global/views/features/spaces/components/Reports/types'

export const SUMMARY_CARD =
  'flex flex-wrap items-end justify-between gap-x-12 gap-y-6 rounded-xl bg-card px-6 pt-5 pb-2.5'

export const BalanceSummaryCard = ({
  total,
  totalCopyValue,
  chart,
  onSelectPoint,
  onCopy,
}: {
  total: string
  totalCopyValue: string
  chart: ReportChart
  onSelectPoint: (id: string) => void
  onCopy: (value: string) => void
}): ReactElement => (
  <div className={SUMMARY_CARD}>
    <div className="flex flex-col gap-2 pb-3.5">
      <Typography variant="paragraph-small" color="muted">
        Total balance
      </Typography>
      <div className="flex items-center gap-1.5">
        <Typography variant="h2" as="p" className="whitespace-nowrap select-all">
          {total}
        </Typography>
        <CopyValueButton value={totalCopyValue} label="Copy total balance" onCopy={onCopy} />
      </div>
    </div>
    <BalanceLineChart chart={chart} onSelect={onSelectPoint} />
  </div>
)
