import type { ReactElement } from 'react'

import { cn } from '@safe-global/views/utils/cn'

import type { ReportChange } from '@safe-global/views/features/spaces/components/Reports/types'

const TONES: Record<ReportChange['tone'], string> = {
  up: 'text-success-strong',
  down: 'text-destructive',
  muted: 'text-muted-foreground',
}

export const ChangeValue = ({ change }: { change: ReportChange }): ReactElement => (
  <span className={cn('tabular-nums', TONES[change.tone])}>
    {change.amount}
    {change.percent && <span className="ml-1">{change.percent}</span>}
  </span>
)
