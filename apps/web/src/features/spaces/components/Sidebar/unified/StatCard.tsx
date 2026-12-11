import type { ReactElement, ReactNode } from 'react'
import { cn } from '@safe-global/views/utils/cn'
import { Panel } from './HomePages'

/**
 * One column of the balance card. Every column has the same fixed rows (label, value, bar slot, caption), so values and
 * captions line up across the card whether or not a column has a bar or a switch.
 */
export const Stat = ({
  label,
  action,
  value,
  bar,
  caption,
  className,
  testId,
}: {
  label: string
  /** One small button on the label row, shown while its column is hovered or focused. */
  action?: ReactNode
  value: ReactNode
  /** Sits in a 6px slot between value and caption that every column keeps. */
  bar?: ReactNode
  caption: ReactNode
  className?: string
  testId: string
}): ReactElement => (
  <div
    className={cn('group/stat flex min-w-0 flex-col gap-1.5 border-border px-5 py-4', className)}
    data-testid={testId}
  >
    <div className="flex h-6 items-center justify-between gap-3">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {action && <span className={ACTION_REVEAL}>{action}</span>}
    </div>
    <span className="truncate text-xl leading-7 font-semibold tracking-tight">{value}</span>
    <div className="h-1.5">{bar}</div>
    <div className={CAPTION_CLASS}>{caption}</div>
  </div>
)

export const CAPTION_CLASS =
  'flex h-6 min-w-0 items-center gap-2 overflow-hidden text-xs whitespace-nowrap text-muted-foreground'
/** Hairlines between columns, by position: stacked, two by two, then four across. */
export const COLUMN_SPLIT = [
  '',
  'border-t sm:border-t-0 sm:border-l',
  'border-t xl:border-t-0 xl:border-l',
  'border-t sm:border-l xl:border-t-0',
]
// Hidden at rest but still tabbable; shown on hover or focus in its column, and always where there's no hover.
const ACTION_REVEAL =
  'shrink-0 opacity-0 transition-opacity group-hover/stat:opacity-100 group-focus-within/stat:opacity-100 [@media(hover:none)]:opacity-100'

/** Four stats in one card: four across when wide, two by two, then stacked. */
export const StatCard = ({ children }: { children: ReactNode }): ReactElement => (
  <Panel className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">{children}</Panel>
)

/** A thin bar for what share of a total is in one state, such as earning. */
export const ShareBar = ({ share, label }: { share: number; label: string }): ReactElement => (
  <div
    className="flex h-full overflow-hidden rounded-full bg-muted"
    role="img"
    aria-label={`${Math.round(share * 100)}% ${label}`}
  >
    <div className="bg-success-strong" style={{ width: `${Math.min(1, Math.max(0, share)) * 100}%` }} />
  </div>
)
