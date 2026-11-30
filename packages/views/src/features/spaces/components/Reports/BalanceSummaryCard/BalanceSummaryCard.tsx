import type { ReactElement } from 'react'

import { Typography } from '@safe-global/views/components/ui/typography'

import { BalanceBars } from '../BalanceBars'
import { CopyValueButton } from '../CopyValueButton'
import type { ReportBar } from '../types'

export const BalanceSummaryCard = ({
  total,
  totalCopyValue,
  copiedValue,
  bars,
  onSelectBar,
  onCopy,
}: {
  total: string
  totalCopyValue: string
  copiedValue?: string
  bars: ReportBar[]
  onSelectBar: (id: string) => void
  onCopy: (value: string) => void
}): ReactElement => (
  <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6 rounded-xl bg-card px-6 pt-5 pb-3">
    <div className="flex flex-col gap-2 pb-3">
      <Typography variant="paragraph-small" color="muted">
        Total balance
      </Typography>
      <div className="flex items-center gap-1">
        <Typography variant="h2" className="select-all">
          {total}
        </Typography>
        <CopyValueButton value={totalCopyValue} label="Copy total balance" copiedValue={copiedValue} onCopy={onCopy} />
      </div>
    </div>
    <BalanceBars bars={bars} onSelect={onSelectBar} />
  </div>
)
