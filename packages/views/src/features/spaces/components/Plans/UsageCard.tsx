import type { ReactNode } from 'react'
import { Info } from 'lucide-react'
import { Avatar, AvatarFallback } from '@safe-global/views/components/ui/avatar'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { Typography } from '@safe-global/views/components/ui/typography'
import type { Meter } from '@safe-global/views/features/spaces/components/Plans/types'

export const InfoTip = ({ text, 'data-testid': testId }: { text: string; 'data-testid'?: string }) => (
  <Tooltip>
    <TooltipTrigger render={<span className="inline-flex shrink-0" data-testid={testId} />}>
      <Info className="size-4 text-muted-foreground" />
    </TooltipTrigger>
    <TooltipContent className="max-w-65">{text}</TooltipContent>
  </Tooltip>
)

export const MeterCount = ({ meter, left }: { meter: Meter | null; left: number | null }) => {
  if (meter === null) return '—'
  if (left === null) return 'Unlimited'
  return (
    <>
      <span data-testid="meter-left">{left}</span>{' '}
      <Typography variant="paragraph-small" color="muted">
        / {meter.quota}
      </Typography>
    </>
  )
}

export type UsageLabel = { icon: ReactNode; label: string; tooltip?: string }

export const UsageCard = ({
  icon,
  label,
  tooltip,
  isExhausted = false,
  children,
}: UsageLabel & { isExhausted?: boolean; children: ReactNode }) => (
  <Card variant="muted-secondary" radius="lg-xl" size="sm" bordered className="flex-1">
    <CardContent className="flex items-center justify-between">
      <div className="mr-4 flex items-center gap-3">
        <Avatar>
          <AvatarFallback surface="card">{icon}</AvatarFallback>
        </Avatar>
        <Typography variant="paragraph-medium">{label}</Typography>
        {tooltip && <InfoTip text={tooltip} />}
      </div>
      <Typography
        variant="paragraph-bold"
        className="flex items-center gap-1.5 whitespace-nowrap"
        data-testid={isExhausted ? 'meter-exhausted' : undefined}
      >
        {isExhausted && <span aria-hidden className="size-1.5 rounded-full bg-destructive" />}
        {children}
      </Typography>
    </CardContent>
  </Card>
)
