import { Info } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { Typography } from '@safe-global/views/components/ui/typography'
import type { SafeLimit } from '@safe-global/views/features/spaces/components/SelectedCounter/types'

const SelectedCounter = ({
  count,
  limit,
  isAtLimit,
  tooltip,
  label = 'selected',
}: {
  count: number
  /** Null when the plan has no cap on Safe accounts, undefined while the cap is unknown. */
  limit: SafeLimit
  isAtLimit: boolean
  tooltip: string
  /** Text after the count, e.g. "selected" or "in Workspace"; empty for a plain readout ("3 of 20"). */
  label?: string
}) => (
  <Typography
    variant={isAtLimit ? 'paragraph-small-bold' : 'paragraph-small'}
    color={isAtLimit ? 'warning' : 'muted'}
    data-testid="selected-count"
    className="flex shrink-0 items-center gap-1.5 whitespace-nowrap"
  >
    <span>
      {/* Fixed-width, right-aligned digit cell so the row doesn't shift when the count changes width. */}
      <span className="inline-block min-w-[2ch] text-right tabular-nums">{count}</span>
      {typeof limit === 'number' ? ` of ${limit}` : ''}
      {label && ` ${label}`}
    </span>
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex cursor-help" />}>
        <Info className="size-4" />
      </TooltipTrigger>
      <TooltipContent className="whitespace-pre-line">{tooltip}</TooltipContent>
    </Tooltip>
  </Typography>
)

export const safeLimitTooltip = (limit: SafeLimit): string => {
  if (limit === undefined) {
    return "Your plan's Safe account limit isn't available yet"
  }
  if (limit === null) {
    return 'Your plan has no limit on Safe accounts per Workspace'
  }
  return `You can add up to ${limit} Safe accounts per Workspace`
}

export default SelectedCounter
