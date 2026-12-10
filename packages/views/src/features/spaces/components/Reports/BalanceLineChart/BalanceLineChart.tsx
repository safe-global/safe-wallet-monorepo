import type { ReactElement } from 'react'

import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'

import type { ReportChart } from '@safe-global/views/features/spaces/components/Reports/types'

/** Up to 6 month ends and Now, oldest on the left. Hover shows the date and total; click opens that row. */
export const BalanceLineChart = ({
  chart,
  onSelect,
}: {
  chart: ReportChart
  onSelect: (id: string) => void
}): ReactElement => (
  <div
    className="relative flex w-full items-start sm:w-110"
    role="group"
    aria-label="Total balance at the last 6 month ends and now"
  >
    <svg
      className="pointer-events-none absolute inset-x-0 top-0 h-21 w-full text-foreground"
      viewBox={chart.viewBox}
      preserveAspectRatio="none"
      aria-hidden
    >
      <path d={chart.areaPath} className="fill-foreground/5" />
      <path
        d={chart.linePath}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
    {chart.points.map((point) => (
      <Tooltip key={point.id}>
        <TooltipTrigger
          render={
            <button
              type="button"
              className="group/point flex min-w-0 flex-1 cursor-pointer flex-col items-center"
              aria-label={`${point.tooltipTitle}: ${point.value}`}
              onClick={() => onSelect(point.id)}
            />
          }
        >
          <span className="relative block h-21 w-full">
            <span
              className={cn(
                'absolute left-1/2 size-2.5 -translate-1/2 rounded-full border-2 border-foreground transition-all',
                'group-hover/point:size-3.5 group-focus-visible/point:size-3.5',
                point.isCurrent ? 'bg-foreground' : 'bg-card',
              )}
              style={{ top: point.dotTop }}
            />
          </span>
          <Typography
            variant={point.isCurrent ? 'paragraph-mini-bold' : 'paragraph-mini'}
            color={point.isCurrent ? 'default' : 'muted'}
            className="block h-7 w-full border-t text-center leading-7"
          >
            {point.label}
          </Typography>
        </TooltipTrigger>
        <TooltipContent>
          {point.tooltipTitle}
          <br />
          <strong>{point.value}</strong>
        </TooltipContent>
      </Tooltip>
    ))}
  </div>
)
