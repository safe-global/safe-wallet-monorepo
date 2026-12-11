import type { ReactElement } from 'react'

import ArrowDown from '@safe-global/views/assets/images/balances/change-down.svg'
import ArrowUp from '@safe-global/views/assets/images/balances/change-up.svg'
import { cn } from '@safe-global/views/utils/cn'

import type { ReportChange } from '@safe-global/views/features/spaces/components/Reports/types'

const TONES: Record<ReportChange['tone'], string> = {
  up: 'text-success-strong',
  down: 'text-destructive',
  muted: 'text-muted-foreground',
}

// The arrows of the Assets page's 24h change
const DIRECTIONS = {
  up: { Arrow: ArrowUp, label: 'Increase' },
  down: { Arrow: ArrowDown, label: 'Decrease' },
}

export const ChangeValue = ({ change }: { change: ReportChange }): ReactElement => {
  const direction = change.tone === 'muted' ? undefined : DIRECTIONS[change.tone]
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1 align-middle whitespace-nowrap tabular-nums',
        TONES[change.tone],
      )}
    >
      {direction && (
        <>
          <direction.Arrow aria-hidden className="h-[6px] w-[9px] shrink-0" />
          <span className="sr-only">{direction.label}</span>
        </>
      )}
      <span className="truncate" title={change.amount}>
        {change.amount}
      </span>
      {change.percent && <span className="shrink-0">{change.percent}</span>}
    </span>
  )
}
