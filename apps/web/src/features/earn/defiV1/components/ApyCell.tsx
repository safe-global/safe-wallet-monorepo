import type { ReactNode } from 'react'
import { Sparkles } from 'lucide-react'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@safe-global/views/components/ui/hover-card'
import { cn } from '@safe-global/views/utils/cn'
import { DEFI_V1_COPY, formatApy } from '../copy'
import { apyTrend, average } from '../shelf'
import type { Opportunity } from '../types'

const COPY = DEFI_V1_COPY.apyCard

export const Sparkline = ({
  values,
  width = 48,
  height = 16,
  className,
}: {
  values: number[]
  width?: number
  height?: number
  className?: string
}) => {
  const min = Math.min(...values)
  const range = Math.max(...values) - min || 1
  const pad = 2
  const points = values.map((value, index) => [
    pad + (index / (values.length - 1)) * (width - pad * 2),
    pad + (1 - (value - min) / range) * (height - pad * 2),
  ])
  const [lastX, lastY] = points[points.length - 1]
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={cn('shrink-0 overflow-visible text-chart-3', className)}
      aria-hidden
    >
      <polyline
        points={points.map((point) => point.join(',')).join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={lastX} cy={lastY} r={2} fill="currentColor" />
    </svg>
  )
}

const Line = ({ label, value, strong }: { label: ReactNode; value: string; strong?: boolean }) => (
  <div className="flex items-center justify-between gap-4">
    <span className={strong ? 'font-medium' : 'text-muted-foreground'}>{label}</span>
    <span className={cn('tabular-nums', strong && 'font-semibold')}>{value}</span>
  </div>
)

const ApyBreakdown = ({ opportunity }: { opportunity: Opportunity }) => {
  const trend = apyTrend(opportunity)
  const { incentive } = opportunity
  return (
    <div className="flex flex-col gap-3 text-xs" data-testid="apy-breakdown">
      <div className="flex flex-col gap-1.5">
        <Line label={COPY.net} value={formatApy(opportunity.apy)} strong />
        {incentive && (
          <>
            <Line label={COPY.base} value={formatApy(opportunity.apy - incentive.apy)} />
            <span className="pt-1 text-muted-foreground">{COPY.rewards(1)}</span>
            <div className="flex items-center justify-between gap-4">
              <span className="flex min-w-0 items-center gap-1.5">
                <Sparkles className="size-3.5 shrink-0 text-chart-3" aria-hidden />
                <span className="truncate">
                  <span className="font-medium">{incentive.token}</span>{' '}
                  <span className="text-muted-foreground">{COPY.ends(incentive.ends)}</span>
                </span>
              </span>
              <span className="tabular-nums">+{formatApy(incentive.apy)}</span>
            </div>
            <span className="text-muted-foreground">{COPY.kind[incentive.kind]}</span>
          </>
        )}
      </div>
      <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
        <span className="flex flex-col">
          <span className="text-muted-foreground">{COPY.average}</span>
          <span className="font-medium tabular-nums">{formatApy(average(trend))}</span>
        </span>
        <Sparkline values={trend} width={96} height={28} />
      </div>
      <p className="text-muted-foreground">{COPY.note}</p>
    </div>
  )
}

/** Net APY with a sparkle when rewards are included, a week's trend, and the breakdown on hover. */
export const ApyValue = ({
  opportunity,
  size = 'sm',
  showTrend = true,
}: {
  opportunity: Opportunity
  size?: 'sm' | 'lg'
  showTrend?: boolean
}) => (
  <HoverCard>
    <HoverCardTrigger
      delay={150}
      render={
        <span
          className="flex w-fit cursor-default items-center gap-2"
          data-testid={`apy-${opportunity.id}`}
          onClick={(event) => event.stopPropagation()}
        />
      }
    >
      <span
        className={cn(
          'flex items-center gap-1 font-semibold tabular-nums',
          size === 'lg' ? 'text-2xl' : 'text-sm',
          'underline decoration-dotted decoration-muted-foreground/50 underline-offset-4',
        )}
      >
        {formatApy(opportunity.apy)}
        {opportunity.incentive && (
          <Sparkles
            className={cn('shrink-0 text-chart-3', size === 'lg' ? 'size-4' : 'size-3.5')}
            aria-label={COPY.hasRewards}
          />
        )}
      </span>
      {showTrend && <Sparkline values={apyTrend(opportunity)} />}
    </HoverCardTrigger>
    <HoverCardContent side="bottom" align="start" className="w-72">
      <ApyBreakdown opportunity={opportunity} />
    </HoverCardContent>
  </HoverCard>
)
