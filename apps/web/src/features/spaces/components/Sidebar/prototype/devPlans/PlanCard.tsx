// Prototype copy of dev's PlanCard (Nov 26), so the prototype shows the newest plans design.
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import { Link } from '@safe-global/views/components/ui/link'
import { List, ListItem } from '@safe-global/views/components/ui/list'
import { Separator } from '@safe-global/views/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@safe-global/views/components/ui/tabs'
import { Typography } from '@safe-global/views/components/ui/typography'
import { CONTACT_SALES_URL } from '../../../../constants'
import Track from '@/components/common/Track'
import { trackEvent } from '@/services/analytics'
import { SAFE_PRO_EVENTS, SAFE_PRO_PLANS_LABELS } from '@/services/analytics/events/safe-pro'
import { MixpanelEventParams, PlanCtaKind, type PlanLocation } from '@/services/analytics/mixpanel-events'
import { cn } from '@safe-global/views/utils/cn'
import { RECOMMENDED_PLAN } from '@safe-global/views/features/spaces/components/Plans/planCatalog'
import type {
  CurrentPlan,
  PlanCta as PlanCtaKindOf,
  PlanPick,
  PlanSeatOption,
  PlanTier,
} from '@safe-global/views/features/spaces/components/Plans/types'
import { FeatureCheck } from '../../../Plans/FeatureCheck'
import {
  getBestYearlySaving,
  getCardSaving,
  getPlanCta,
  getPlanPrice,
  isOnPlan,
  opensOnSize,
  pickProps,
  pickSeatOption,
  plansClickParams,
} from './planTiers'

const CTA_KIND: Partial<Record<PlanCtaKindOf['kind'], PlanCtaKind>> = {
  billing: PlanCtaKind.ADD_PAYMENT_METHOD,
  change: PlanCtaKind.SWITCH_PLAN,
  subscribe: PlanCtaKind.CONTINUE_WITH_PLAN,
}

const SUPPORT_HIGHLIGHT_CLASSES = [
  'absolute -inset-x-[0.08em] bottom-[calc(2px-0.06em)] -z-10 h-1 origin-left bg-mint',
  'scale-x-0 transition-transform duration-[450ms] ease-soft motion-reduce:transition-none',
  'group-hover/plan:scale-x-100 group-hover/plan:delay-75 group-focus-within/plan:scale-x-100',
].join(' ')

/** The price of a plan sold in several sizes, until the user picks one. */
export const UNPICKED_PRICE = { headline: 'Custom', suffix: 'price per Safe' }

const optionKey = (option: PlanSeatOption) => option.priceId ?? option.paymentLinkId ?? option.label

const seatsShort = (option: PlanSeatOption): string =>
  option.seats ? `${option.seats} Safes` : option.label.replace(/Safe accounts$/, 'Safes')

const Seats = ({
  options,
  value,
  onChange,
  label,
}: {
  options: PlanSeatOption[]
  /** Null until the user picks a size. */
  value: PlanSeatOption | null
  onChange: (option: PlanSeatOption) => void
  label?: string
}) =>
  options.length > 1 ? (
    <Tabs
      value={value ? optionKey(value) : null}
      onValueChange={(key) => {
        const next = options.find((option) => optionKey(option) === key)
        if (next) onChange(next)
      }}
    >
      <TabsList aria-label={label} className="w-full" data-testid="plan-seats-switch">
        {options.map((option) => (
          <TabsTrigger key={optionKey(option)} value={optionKey(option)} aria-label={option.label}>
            {seatsShort(option)}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  ) : (
    <div
      className="flex h-9 items-center justify-center rounded-md bg-muted text-sm font-medium text-muted-foreground"
      aria-label={label}
      data-testid="plan-seats-fixed"
    >
      {options[0] && seatsShort(options[0])}
    </div>
  )

export type PlanCardActions = {
  onSubscribe?: (pick: PlanPick) => void
  onManage?: () => void
  isBusy?: boolean
  currentPlan?: CurrentPlan
  readOnly?: boolean
  location: PlanLocation
  onCta?: (pick: PlanPick, cta: PlanCtaKindOf) => void
  /** Prototype: a free account sees the plans as a free trial of this many days. */
  trialDays?: number
}

const SalesCta = ({
  label,
  kind,
  location,
  onClick,
  isPrimary = false,
}: {
  label: string
  kind: 'sales' | 'account-team'
  location: PlanLocation
  onClick?: () => void
  isPrimary?: boolean
}) => {
  const trackLabel = kind === 'sales' ? SAFE_PRO_PLANS_LABELS.talk_to_sales : SAFE_PRO_PLANS_LABELS.account_team
  return (
    <Track
      {...SAFE_PRO_EVENTS.PLANS_CLICKED}
      label={trackLabel}
      mixpanelParams={plansClickParams(trackLabel, location)}
      as="div"
    >
      <Button
        variant={isPrimary ? 'default' : 'outline'}
        size="lg"
        weight="semibold"
        className="w-full"
        render={<a href={CONTACT_SALES_URL} target="_blank" rel="noopener noreferrer" />}
        onClick={onClick}
      >
        {label}
        <ArrowUpRight data-icon="inline-end" />
      </Button>
    </Track>
  )
}

const PlanCta = ({
  pick,
  isPrimary,
  currentPlan,
  onSubscribe,
  onManage,
  isBusy,
  location,
  onCta,
  trialDays,
}: { pick: PlanPick; isPrimary: boolean } & PlanCardActions) => {
  const cta = getPlanCta(pick, currentPlan)
  const label = trialDays && cta.kind === 'subscribe' ? 'Start free trial' : cta.label

  switch (cta.kind) {
    case 'sales':
      return <SalesCta label={cta.label} kind={cta.kind} location={location} onClick={() => onCta?.(pick, cta)} />
    case 'account-team':
      return <SalesCta label={cta.label} kind={cta.kind} location={location} />
    case 'current':
      return (
        <Button variant="outline" size="lg" weight="semibold" className="w-full" disabled>
          {cta.label}
        </Button>
      )
    case 'billing':
    case 'subscribe':
    case 'change':
      return (
        <Button
          variant={isPrimary ? 'default' : 'outline'}
          size="lg"
          weight="semibold"
          accentIcon={isPrimary}
          className="w-full"
          disabled={isBusy}
          onClick={() => {
            trackEvent(SAFE_PRO_EVENTS.PLAN_CTA_CLICKED, {
              ...pickProps(pick),
              [MixpanelEventParams.CTA]: CTA_KIND[cta.kind],
              [MixpanelEventParams.PLAN_IS_CURRENT]: Boolean(pick.tier.isCurrent),
              [MixpanelEventParams.LOCATION]: location,
            })
            onCta?.(pick, cta)
            if (cta.kind === 'billing') onManage?.()
            else onSubscribe?.(pick)
          }}
        >
          {label}
          <ArrowRight data-icon="inline-end" />
        </Button>
      )
    default: {
      const _exhaustive: never = cta
      return _exhaustive
    }
  }
}

export const PlanCard = ({
  tier,
  seatsLabel,
  onSeatsChange,
  counterpartTier,
  onSwitchToYearly,
  seatOptions = tier.options,
  isOnlyCard = false,
  ...actions
}: {
  tier: PlanTier
  seatsLabel?: string
  onSeatsChange?: (label: string) => void
  counterpartTier?: PlanTier
  onSwitchToYearly?: () => void
  /** The sizes in the tabs; a single-card picker lists the sizes of every plan. */
  seatOptions?: PlanSeatOption[]
  /** The card stands alone, so it always takes the selected look and the primary button. */
  isOnlyCard?: boolean
} & PlanCardActions) => {
  const { subtitle, supportLevel, supportDetail } = tier.copy ?? {}
  const isPrimary = isOnlyCard || tier.name === RECOMMENDED_PLAN
  const isOnThisPlan = isOnPlan(tier, actions.currentPlan)
  const isFeatured = isOnlyCard || isOnThisPlan || (isPrimary && !actions.currentPlan)
  const option = pickSeatOption(tier, actions.currentPlan, seatsLabel)
  const isCurrentPlan = isOnThisPlan && Boolean(tier.isCurrent) && option?.priceId === tier.currentPriceId
  const hasPicked = seatsLabel !== undefined || opensOnSize(tier, actions.currentPlan)
  const price = !option ? undefined : hasPicked ? getPlanPrice(tier, option) : UNPICKED_PRICE
  const isYearly = tier.billingCycle === 'year'
  const saving = hasPicked ? getCardSaving(tier, option, counterpartTier) : undefined
  const unpickedSaving = hasPicked || isYearly ? undefined : getBestYearlySaving(tier, counterpartTier)
  const features = option?.features?.length ? option.features : tier.features
  const trialDays = option?.paymentLinkId ? actions.trialDays : undefined
  const isStruck = Boolean(trialDays) && hasPicked
  const talkToSales = (isPrimaryCta: boolean) =>
    option && (
      <SalesCta
        label="Talk to sales"
        kind="sales"
        location={actions.location}
        isPrimary={isPrimaryCta}
        onClick={() => actions.onCta?.({ tier, option }, { kind: 'sales', label: 'Talk to sales' })}
      />
    )

  // Always render all five rows so the subgrid lines up across cards.
  return (
    <Card
      variant={isFeatured ? 'default' : 'muted-secondary'}
      bordered={!isFeatured}
      selected={isFeatured || undefined}
      shadowOnHover={isFeatured}
      highlightOnHover={!isFeatured}
      size="offer"
      radius="lg-xl"
      className={cn(
        'group/plan min-w-0 @4xl:row-span-5 @4xl:grid @4xl:grid-rows-subgrid',
        // The featured card goes grey while another card is hovered.
        isFeatured && 'group-has-[[data-hover-plan]:hover]/plans:bg-muted-secondary',
      )}
      data-testid={tier.isCurrent ? 'current-plan-card' : 'plan-card'}
      data-hover-plan={!isFeatured || undefined}
    >
      <CardContent className="flex min-w-0 flex-col @2xl:@max-4xl:grid @2xl:@max-4xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @2xl:@max-4xl:grid-rows-[auto_1fr_auto_auto_auto] @2xl:@max-4xl:gap-x-10 @4xl:row-span-5 @4xl:grid @4xl:grid-cols-[minmax(0,1fr)] @4xl:grid-rows-subgrid">
        <div className="flex flex-col gap-1.5 @2xl:@max-4xl:col-start-1 @2xl:@max-4xl:row-start-1">
          <div className="flex items-center gap-2">
            <Typography variant="h4">{tier.name}</Typography>
            {isCurrentPlan && (
              <Badge variant="mint" size="status" shape="status" data-testid="plan-current-badge">
                Current
              </Badge>
            )}
          </div>
          {subtitle && (
            <Typography variant="paragraph-small" color="muted">
              {subtitle}
            </Typography>
          )}
        </div>

        <div className="mt-5 flex flex-col gap-0.5 @2xl:@max-4xl:col-start-1 @2xl:@max-4xl:row-start-3">
          {price && (
            <div className={cn('flex items-baseline gap-1', isStruck && 'text-muted-foreground line-through')}>
              <Typography variant="h3" className={cn(isStruck && 'text-muted-foreground')}>
                {price.headline}
              </Typography>
              <Typography variant="paragraph-small" color="muted">
                {price.suffix}
              </Typography>
            </div>
          )}
          {trialDays && (
            <Typography variant="paragraph-bold" className="text-badge-dot-success" data-testid="plan-trial">
              Free for {trialDays} days
            </Typography>
          )}
          {saving && isYearly && (
            <Typography variant="paragraph-small" className="flex items-center gap-1" data-testid="plan-yearly-saving">
              <Check aria-hidden className="size-3.5 shrink-0 text-accent-success" />
              Save {saving.amount} ({saving.percent}) vs monthly
            </Typography>
          )}
          {(saving || unpickedSaving) && !isYearly && onSwitchToYearly && (
            <Typography variant="paragraph-small">
              <Link
                render={<button type="button" />}
                variant="muted"
                data-testid="plan-yearly-saving"
                onClick={onSwitchToYearly}
              >
                {saving
                  ? `Save ${saving.amount} (${saving.percent}) with yearly`
                  : `Save up to ${unpickedSaving} with yearly`}
              </Link>
            </Typography>
          )}
        </div>

        <div className="mt-5 flex flex-col gap-2.5 @2xl:@max-4xl:col-start-1 @2xl:@max-4xl:row-start-4">
          {option && (
            <>
              <Seats
                options={seatOptions}
                value={hasPicked ? option : null}
                onChange={(next) => onSeatsChange?.(next.label)}
                label={isOnlyCard ? 'Safe accounts' : `Safe accounts for ${tier.name}`}
              />
              {!actions.readOnly && (
                <div className="flex flex-wrap gap-2 *:min-w-max *:flex-1 *:basis-0" data-testid="plan-ctas">
                  {hasPicked ? (
                    <>
                      <PlanCta pick={{ tier, option }} isPrimary={isPrimary} {...actions} />
                      {tier.name === RECOMMENDED_PLAN && talkToSales(false)}
                    </>
                  ) : (
                    talkToSales(isPrimary)
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-6 @2xl:@max-4xl:col-start-2 @2xl:@max-4xl:row-span-4 @2xl:@max-4xl:row-start-1 @2xl:@max-4xl:mt-0">
          <Separator className="@2xl:@max-4xl:hidden" />
          <div className="flex flex-col gap-3">
            {features.length > 0 && <Typography variant="paragraph-small-bold">What&apos;s included</Typography>}
            <List className="gap-3" data-testid="plan-features">
              {features.map((label) => (
                <ListItem key={label} size="sm" className="items-start py-0">
                  <FeatureCheck />
                  <Typography variant="paragraph-small">{label}</Typography>
                </ListItem>
              ))}
            </List>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-5 @2xl:@max-4xl:col-span-2 @2xl:@max-4xl:col-start-1 @2xl:@max-4xl:row-start-5">
          {(supportLevel || supportDetail) && (
            <>
              <Separator />
              <div className="flex flex-col gap-1" data-testid="plan-support">
                {supportLevel && (
                  <Typography variant="paragraph-bold" data-testid="plan-support-level">
                    <span className="relative isolate">
                      {supportLevel}
                      <span aria-hidden className={SUPPORT_HIGHLIGHT_CLASSES} />
                    </span>{' '}
                    support
                  </Typography>
                )}
                {supportDetail && (
                  <Typography variant="paragraph-small" color="muted">
                    {supportDetail}
                  </Typography>
                )}
              </div>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
