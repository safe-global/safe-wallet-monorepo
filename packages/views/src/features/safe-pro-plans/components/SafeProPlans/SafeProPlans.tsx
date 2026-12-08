import { Fragment, useState, type ReactNode } from 'react'
import { ArrowUpRight, Check } from 'lucide-react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@safe-global/views/components/ui/tabs'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'
import {
  PLAN_ORDER,
  type CompareSection,
  type CompareValue,
  type TrialPlanName,
} from '@safe-global/views/features/spaces/components/Plans/planCatalog'

export type BillingCycle = 'month' | 'year'

export type TrialPlan = {
  name: TrialPlanName
  subtitle: string
  options: { seats: number; price: Record<BillingCycle, number> }[]
}

export type TryForFreeChoice = { plan: TrialPlanName; billingCycle: BillingCycle; seats: number }

type SafeProPlansProps = {
  logo: ReactNode
  plans: TrialPlan[]
  enterprise: { subtitle: string; seatsLabel: string; contactSalesUrl: string }
  sections: CompareSection[]
  currency: string
  trialDays: number
  signInUrl: string
  onTryForFree?: (choice: TryForFreeChoice) => void
}

const PEEK_ROWS = 5
const GRID = 'grid grid-cols-[repeat(4,minmax(200px,1fr))]'
const ENTERPRISE_GLOW = {
  backgroundImage:
    'linear-gradient(180deg, var(--card) 0%, color-mix(in srgb, var(--color-static-text-brand) 20%, var(--card)) 100%)',
}
const CYCLE_LABEL: Record<BillingCycle, string> = { month: 'Monthly', year: 'Yearly' }

const formatPrice = (amount: number, currency: string): string =>
  new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)

/** The first rows across sections, so the collapsed table always shows PEEK_ROWS features. */
const peekSections = (sections: CompareSection[]): CompareSection[] => {
  let left = PEEK_ROWS
  return sections.flatMap((section) => {
    if (left <= 0) return []
    const rows = section.rows.slice(0, left)
    left -= rows.length
    return [{ ...section, rows }]
  })
}

const SeatsBox = ({ children }: { children: ReactNode }) => (
  <div className="flex h-9 items-center justify-center rounded-md bg-muted text-sm font-medium text-muted-foreground">
    {children}
  </div>
)

const Price = ({
  amount,
  billingCycle,
  trialDays,
}: {
  amount: string
  billingCycle: BillingCycle
  trialDays: number
}) => (
  <div className="flex flex-col gap-0.5">
    <div className="flex items-baseline gap-1 text-muted-foreground line-through" data-testid="plan-price">
      <Typography variant="h3" className="text-muted-foreground">
        {amount}
      </Typography>
      <Typography variant="paragraph-small" color="muted">
        /{billingCycle} excl. VAT
      </Typography>
    </div>
    <Typography variant="paragraph-bold" className="text-badge-dot-success">
      Free for {trialDays} days
    </Typography>
  </div>
)

const TrialPlanHeader = ({
  plan,
  billingCycle,
  currency,
  trialDays,
  signInUrl,
  onTryForFree,
}: {
  plan: TrialPlan
  billingCycle: BillingCycle
  currency: string
  trialDays: number
  signInUrl: string
  onTryForFree?: (choice: TryForFreeChoice) => void
}) => {
  const [seats, setSeats] = useState(plan.options[0].seats)
  const option = plan.options.find((o) => o.seats === seats) ?? plan.options[0]

  return (
    <div className="flex h-full flex-col border-l border-border p-6">
      <div className="flex flex-col gap-1.5">
        <Typography variant="h4">{plan.name}</Typography>
        <Typography variant="paragraph-small" color="muted">
          {plan.subtitle}
        </Typography>
      </div>
      <div className="mt-auto flex flex-col pt-5">
        <Price
          amount={formatPrice(option.price[billingCycle], currency)}
          billingCycle={billingCycle}
          trialDays={trialDays}
        />
        <div className="mt-5 flex flex-col gap-2.5">
          {plan.options.length > 1 ? (
            <Tabs value={String(seats)} onValueChange={(value) => setSeats(Number(value))}>
              <TabsList className="w-full" aria-label={`${plan.name} Safe accounts`}>
                {plan.options.map(({ seats: count }) => (
                  <TabsTrigger key={count} value={String(count)}>
                    {count} Safes
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          ) : (
            <SeatsBox>{option.seats} Safe accounts</SeatsBox>
          )}
          <Button
            size="lg"
            weight="semibold"
            accentIcon
            className="w-full"
            render={<a href={signInUrl} target="_blank" rel="noopener noreferrer" />}
            onClick={() => onTryForFree?.({ plan: plan.name, billingCycle, seats: option.seats })}
          >
            Try for free
            <ArrowUpRight data-icon="inline-end" />
          </Button>
        </div>
      </div>
    </div>
  )
}

const EnterpriseHeader = ({ subtitle, seatsLabel, contactSalesUrl }: SafeProPlansProps['enterprise']) => (
  <div className="flex h-full flex-col border-l border-border p-6" style={ENTERPRISE_GLOW}>
    <div className="flex flex-col gap-1.5">
      <Typography variant="h4">Enterprise</Typography>
      <Typography variant="paragraph-small" color="muted">
        {subtitle}
      </Typography>
    </div>
    <div className="mt-auto flex flex-col pt-5">
      <Typography variant="h3">Custom</Typography>
      <div className="mt-5 flex flex-col gap-2.5">
        <SeatsBox>{seatsLabel}</SeatsBox>
        <Button
          variant="outline"
          size="lg"
          weight="semibold"
          className="w-full"
          render={<a href={contactSalesUrl} target="_blank" rel="noopener noreferrer" />}
        >
          Contact sales
        </Button>
      </div>
    </div>
  </div>
)

const Cell = ({ value }: { value: CompareValue }) => {
  if (value === true) {
    return (
      <>
        <span aria-hidden className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted">
          <Check className="size-3" strokeWidth={2} />
        </span>
        <span className="sr-only">Included</span>
      </>
    )
  }
  if (value === false) {
    return (
      <>
        <span aria-hidden className="text-muted-foreground">
          —
        </span>
        <span className="sr-only">Not included</span>
      </>
    )
  }
  return <Typography variant="paragraph-small">{value}</Typography>
}

export const SafeProPlans = ({
  logo,
  plans,
  enterprise,
  sections,
  currency,
  trialDays,
  signInUrl,
  onTryForFree,
}: SafeProPlansProps) => {
  const [isExpanded, setIsExpanded] = useState(false)
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('month')

  return (
    <div className="overflow-x-auto rounded-xl bg-card">
      <div className="min-w-[880px]" role="table" aria-label="Compare plans">
        <div className={GRID} role="row">
          <div role="columnheader" className="flex flex-col gap-4 p-6">
            <div className="flex flex-col gap-1.5">
              {logo}
              <Typography variant="paragraph-small" color="muted">
                Advanced security and smarter controls for teams and power users.
              </Typography>
            </div>
            <Tabs
              className="mt-auto"
              value={billingCycle}
              onValueChange={(value) => setBillingCycle(value as BillingCycle)}
            >
              <TabsList className="w-full" aria-label="Billing period">
                {(Object.keys(CYCLE_LABEL) as BillingCycle[]).map((cycle) => (
                  <TabsTrigger key={cycle} value={cycle}>
                    {CYCLE_LABEL[cycle]}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          {plans.map((plan) => (
            <div key={plan.name} role="columnheader">
              <TrialPlanHeader
                plan={plan}
                billingCycle={billingCycle}
                currency={currency}
                trialDays={trialDays}
                signInUrl={signInUrl}
                onTryForFree={onTryForFree}
              />
            </div>
          ))}
          <div role="columnheader">
            <EnterpriseHeader {...enterprise} />
          </div>
        </div>
        <div className="relative">
          {(isExpanded ? sections : peekSections(sections)).map((section) => (
            <Fragment key={section.title}>
              <div role="row" className="flex h-11 items-center border-t border-border bg-muted-secondary px-4">
                <Typography role="rowheader" variant="paragraph-bold">
                  {section.title}
                </Typography>
              </div>
              {section.rows.map((row) => (
                <div key={row.feature} role="row" className={cn(GRID, 'border-t border-border')}>
                  <div role="rowheader" className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3">
                    <Typography variant="paragraph-small">{row.feature}</Typography>
                    {row.isComingSoon && (
                      <Badge variant="subtle" size="status" shape="status">
                        Soon
                      </Badge>
                    )}
                  </div>
                  {PLAN_ORDER.map((plan) => (
                    <div key={plan} role="cell" className="flex items-center border-l border-border px-6 py-3">
                      <Cell value={row.values[plan]} />
                    </div>
                  ))}
                </div>
              ))}
            </Fragment>
          ))}
          {!isExpanded && (
            <div className="absolute inset-x-0 bottom-0 flex h-20 items-end justify-center pb-3">
              <div
                aria-hidden
                className="absolute inset-0 bg-linear-to-b from-card/0 to-card backdrop-blur-[3px] [mask-image:linear-gradient(to_bottom,transparent,black_45%)]"
              />
              <Button
                variant="outline"
                size="sm"
                weight="semibold"
                className="relative"
                onClick={() => setIsExpanded(true)}
              >
                Expand table
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
