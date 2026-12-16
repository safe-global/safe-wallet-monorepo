import type { ReactNode } from 'react'
import { Fuel, Info, WalletCards } from 'lucide-react'
import { Avatar, AvatarFallback } from '@safe-global/views/components/ui/avatar'
import { Badge, BadgeDot } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { Typography } from '@safe-global/views/components/ui/typography'
import { formatDate } from '@safe-global/utils/utils/date'
import { maybePlural } from '@safe-global/utils/utils/formatters'
import { TRIAL_ENDING_SOON_DAYS, trialLabel } from '../../hooks/billing/subscription'
import { TRIAL_DISCLAIMER } from '../../constants'
import type { Meter, PlanSummary } from '@safe-global/views/features/spaces/components/Plans/types'

const TRIAL_SPONSORING_TOOLTIP =
  'Sponsored transactions start with your paid plan. Pay the gas with your connected wallet instead.'

export type CurrentBadge = { label: string; variant: 'brand' | 'warning' }

export const _remaining = ({ used, quota }: Meter): number | null => (quota === null ? null : Math.max(quota - used, 0))

export const seatsTooltip = (tierName: string | undefined, quota: number | null | undefined) =>
  `${tierName ? `Your ${tierName} plan` : 'Your plan'} covers ${quota ?? 'unlimited'} Safe accounts. At ${quota ?? 'unlimited'}, remove one from this Workspace to add another. Safe accounts you leave out remain available in My accounts.`

export const getCurrentBadge = (plan: PlanSummary | null): CurrentBadge | undefined => {
  if (!plan) return undefined
  if (plan.status === 'active') return { label: 'Active', variant: 'brand' }
  const endingSoon = plan.daysLeft !== null && plan.daysLeft <= TRIAL_ENDING_SOON_DAYS
  return {
    label: trialLabel(plan.daysLeft, Number.POSITIVE_INFINITY),
    variant: endingSoon ? 'warning' : 'brand',
  }
}

export const InfoTip = ({ text, 'data-testid': testId }: { text: string; 'data-testid'?: string }) => (
  <Tooltip>
    <TooltipTrigger render={<span className="inline-flex shrink-0" data-testid={testId} />}>
      <Info className="size-4 text-muted-foreground" />
    </TooltipTrigger>
    <TooltipContent className="max-w-65">{text}</TooltipContent>
  </Tooltip>
)

const MeterCount = ({ meter, left }: { meter: Meter | null; left: number | null }) => {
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

type UsageLabel = { icon: ReactNode; label: string; tooltip?: string }

const UsageCard = ({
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

const UsageMeter = ({ meter, ...usage }: UsageLabel & { meter: Meter | null }) => {
  const left = meter && _remaining(meter)
  return (
    <UsageCard {...usage} isExhausted={left === 0}>
      <MeterCount meter={meter} left={left} />
    </UsageCard>
  )
}

const statusText = (plan: PlanSummary | null, endDate: string | null, isSeatsFull: boolean): string | null => {
  if (plan === null) {
    return 'Your Workspace is locked until you choose a plan. Your Safe accounts remain available in My accounts.'
  }
  if (plan.status === 'active') {
    return isSeatsFull ? 'Safe accounts above the limit remain available in My accounts.' : null
  }
  const until = endDate ?? 'the end of the period'
  return !plan.hasPaymentMethod
    ? `Your free access is active until ${until}. Add a payment method before then or choose another plan to keep your Workspace.`
    : plan.daysLeft != null
      ? `Active until ${until} · ${plan.daysLeft} day${maybePlural(plan.daysLeft)} left`
      : `Active until ${until}.`
}

export default function PlanStatusCard({
  plan,
  safeAccounts,
  sponsoredTxs,
  tierName,
  onManage,
  isManaging,
  canManage = plan?.status === 'active',
}: {
  plan: PlanSummary | null
  safeAccounts: Meter | null
  sponsoredTxs: Meter | null
  tierName?: string
  onManage?: () => void
  isManaging?: boolean
  /** Shows "Manage plan": on by default for a paid plan, and worth keeping for a lapsed one that still has a Stripe portal. */
  canManage?: boolean
}) {
  const isTrial = plan?.status === 'trialing'
  const endDate = plan?.periodEndsAt ? formatDate(new Date(plan.periodEndsAt).getTime()) : null
  const badge = getCurrentBadge(plan)
  const text = statusText(plan, endDate, safeAccounts !== null && _remaining(safeAccounts) === 0)

  return (
    <Card radius="xl">
      <CardContent>
        <div className="@container flex flex-col gap-4">
          <div className="flex flex-col gap-4 @2xl:flex-row @2xl:items-start @2xl:justify-between">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <Typography variant="h4">{plan?.name ?? 'No active plan'}</Typography>
                {badge && (
                  <Badge
                    variant="subtle"
                    size="status"
                    shape="status"
                    className="gap-1.5 text-foreground"
                    data-testid="plan-status-badge"
                  >
                    <BadgeDot
                      className={badge.variant === 'warning' ? 'bg-badge-dot-warning' : 'bg-badge-dot-success'}
                    />
                    {badge.label}
                  </Badge>
                )}
              </div>
              {text && (
                <Typography className="flex items-center gap-1">
                  {text}
                  {isTrial && !plan?.hasPaymentMethod && (
                    <InfoTip text={TRIAL_DISCLAIMER} data-testid="trial-disclaimer" />
                  )}
                </Typography>
              )}
            </div>
            {canManage && (
              <Button variant="outline" size="lg" onClick={onManage} disabled={isManaging}>
                Manage plan
              </Button>
            )}
          </div>

          <div className="flex flex-col gap-4 @2xl:flex-row">
            <UsageMeter
              icon={<WalletCards className="size-5" strokeWidth={1.5} />}
              label="Safe accounts available"
              tooltip={seatsTooltip(tierName, safeAccounts?.quota)}
              meter={safeAccounts}
            />
            {isTrial ? (
              <UsageCard
                icon={<Fuel className="size-5" strokeWidth={1.5} />}
                label="Sponsored transactions available"
                tooltip={TRIAL_SPONSORING_TOOLTIP}
              >
                <span data-testid="meter-notice">Starts with your paid plan</span>
              </UsageCard>
            ) : (
              <UsageMeter
                icon={<Fuel className="size-5" strokeWidth={1.5} />}
                label="Sponsored transactions available"
                meter={sponsoredTxs}
              />
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
