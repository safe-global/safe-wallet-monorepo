import { Fragment, useState, type ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@safe-global/views/components/ui/tabs'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'
import { FeatureCheck } from '../../Plans/FeatureCheck'
import { useDarkMode } from '@/hooks/useDarkMode'
import SafeProLockup from '@/public/images/safe-pro/safe-pro-lockup.svg'
import SafeProLockupDark from '@/public/images/safe-pro/safe-pro-lockup-dark.svg'
import { PAID_PLANS } from '../../Plans/plans.storyData'
import { buildPlanTiers, formatPlanPrice } from './devPlans/planTiers'

// Prototype: the Plans page for a free Safe account, modelled on the comparison table at safe.global/pricing.

type PlanName = 'Starter' | 'Business' | 'Enterprise'
type Value = true | '—' | string

const PLANS: { name: PlanName; subtitle: string }[] = [
  { name: 'Starter', subtitle: 'Coordinate your team with a shared home for your Safes and transactions.' },
  { name: 'Business', subtitle: 'Scale with control. Delegate daily operations with hands-on help.' },
  { name: 'Enterprise', subtitle: 'Tailored to your organization, with custom capacity and commercial terms.' },
]

const every = (value: Value): Value[] => [value, value, value]
const fromBusiness: Value[] = ['—', true, true]

const SECTIONS: { title: string; rows: { feature: string; values: Value[] }[] }[] = [
  {
    title: 'Workspace and team',
    rows: [
      { feature: 'Safe accounts', values: ['2 (fixed)', '5 · 10 · 20', 'More than 20'] },
      { feature: 'Workspaces', values: ['1', '1', '1+'] },
      { feature: 'Members', values: every('Unlimited') },
      { feature: 'Two-factor authentication', values: every(true) },
      { feature: 'Activity log', values: every(true) },
      { feature: 'Shared address book', values: every(true) },
    ],
  },
  {
    title: 'Safe Shield',
    rows: [
      { feature: 'Copilot: Basic threat analysis (free for everyone)', values: every(true) },
      { feature: 'Copilot: contract and recipient checks', values: every(true) },
      { feature: 'Transaction simulation', values: every('Automatic on every transaction') },
      { feature: 'Security Hub', values: every('Coverage by plan') },
    ],
  },
  {
    title: 'Controls',
    rows: [
      { feature: 'Policies', values: fromBusiness },
      { feature: 'Proposers', values: fromBusiness },
    ],
  },
  {
    title: 'Execution',
    rows: [
      {
        feature: 'Gas sponsoring',
        values: [
          'Up to 10 transactions / month, all supported networks',
          'Up to 50 transactions / month, all supported networks',
          'No monthly cap, all supported networks',
        ],
      },
      { feature: 'Sponsoring limit per transaction', values: ['€5', '€5', '€10'] },
      {
        feature: 'Enhanced execution — Safenet checks and gas relaying',
        values: ['Per-transaction fee', 'Included', 'Included'],
      },
    ],
  },
  {
    title: 'Support and services',
    rows: [
      { feature: 'Support', values: ['Standard', 'Priority', 'Tailored commitment'] },
      { feature: 'Guided onboarding', values: fromBusiness },
      { feature: 'Uptime target', values: ['—', '—', 'Where agreed in your Order Form'] },
    ],
  },
  {
    title: 'Add-ons',
    rows: [{ feature: 'Partner add-ons', values: every('Available, ordered separately') }],
  },
]

const monthlyPrices = (planName: PlanName): Map<number, string> => {
  const tier = buildPlanTiers(PAID_PLANS).find((t) => t.name === planName && t.billingCycle === 'month')
  const prices = new Map<number, string>()
  for (const option of tier?.options ?? []) {
    if (typeof option.seats === 'number' && option.price !== null) {
      prices.set(option.seats, formatPlanPrice(option.price, tier?.currency ?? 'eur'))
    }
  }
  return prices
}

const PEEK_ROWS = 5

const SIGN_IN_URL = '/?path=/story/pages-onboarding-spaceslist--signed-out'

const GRID = 'grid grid-cols-[repeat(4,minmax(200px,1fr))]'
const ENTERPRISE_GLOW = {
  backgroundImage:
    'linear-gradient(180deg, var(--card) 0%, color-mix(in srgb, var(--color-static-text-brand) 20%, var(--card)) 100%)',
}

const SeatsBox = ({ children }: { children: ReactNode }) => (
  <div className="flex h-9 items-center justify-center rounded-md bg-muted text-sm font-medium text-muted-foreground">
    {children}
  </div>
)

const TRIAL_DAYS = 14

const Price = ({ amount }: { amount: string | null }) => (
  <div className="flex flex-col gap-0.5">
    {amount === null ? (
      <Typography variant="h3">Custom</Typography>
    ) : (
      <div className="flex items-baseline gap-1 text-muted-foreground line-through">
        <Typography variant="h3" className="text-muted-foreground">
          {amount}
        </Typography>
        <Typography variant="paragraph-small" color="muted">
          /month excl. VAT
        </Typography>
      </div>
    )}
    <Typography
      variant="paragraph-bold"
      className={cn('text-badge-dot-success', amount === null && 'invisible')}
      aria-hidden={amount === null || undefined}
    >
      Free for {TRIAL_DAYS} days
    </Typography>
  </div>
)

const PlanHeader = ({ name, subtitle }: { name: PlanName; subtitle: string }) => {
  const prices = monthlyPrices(name)
  const seatOptions = [...prices.keys()]
  const [seats, setSeats] = useState(seatOptions[0])

  return (
    <div
      className="flex h-full flex-col border-l border-border p-6"
      style={name === 'Enterprise' ? ENTERPRISE_GLOW : undefined}
    >
      <div className="flex flex-col gap-1.5">
        <Typography variant="h4">{name}</Typography>
        <Typography variant="paragraph-small" color="muted">
          {subtitle}
        </Typography>
      </div>
      <div className="mt-auto flex flex-col pt-5">
        <Price amount={name === 'Enterprise' ? null : (prices.get(seats ?? 0) ?? '')} />
        <div className="mt-5 flex flex-col gap-2.5">
          {name === 'Business' ? (
            <Tabs value={String(seats)} onValueChange={(value) => setSeats(Number(value))}>
              <TabsList className="w-full" aria-label="Safe accounts">
                {seatOptions.map((option) => (
                  <TabsTrigger key={option} value={String(option)}>
                    {option} Safes
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          ) : (
            <SeatsBox>{name === 'Starter' ? '2 Safe accounts' : 'More than 20 Safe accounts'}</SeatsBox>
          )}
          {name === 'Enterprise' ? (
            <Button variant="outline" size="lg" weight="semibold" className="w-full">
              Contact sales
            </Button>
          ) : (
            <Button
              size="lg"
              weight="semibold"
              className="w-full"
              render={<a href={SIGN_IN_URL} target="_blank" rel="noopener noreferrer" />}
            >
              Try for free
              <ArrowUpRight data-icon="inline-end" className="text-green-400" />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

const Cell = ({ value }: { value: Value }) => {
  if (value === true) {
    return (
      <>
        <FeatureCheck />
        <span className="sr-only">Included</span>
      </>
    )
  }
  if (value === '—') {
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

const Branding = () => {
  const isDarkMode = useDarkMode()
  const Lockup = isDarkMode ? SafeProLockupDark : SafeProLockup
  return (
    <div className="flex flex-col gap-1.5 p-6">
      <Lockup className="-my-1 h-8 w-auto self-start" aria-label="Safe Pro" />
      <Typography variant="paragraph-small" color="muted">
        Advanced security and smarter controls for teams and power users.
      </Typography>
    </div>
  )
}

const FeatureRow = ({ feature, values }: { feature: string; values: Value[] }) => (
  <div role="row" className={cn(GRID, 'border-t border-border')}>
    <div role="rowheader" className="flex items-center px-4 py-3">
      <Typography variant="paragraph-small">{feature}</Typography>
    </div>
    {values.map((value, index) => (
      <div key={PLANS[index].name} role="cell" className="flex items-center border-l border-border px-6 py-3">
        <Cell value={value} />
      </div>
    ))}
  </div>
)

const PEEK = [{ ...SECTIONS[0], rows: SECTIONS[0].rows.slice(0, PEEK_ROWS) }]

export const PlansComparison = () => {
  const [isExpanded, setIsExpanded] = useState(false)

  return (
    <div className="overflow-x-auto rounded-xl bg-card">
      <div className="min-w-[880px]" role="table" aria-label="Compare plans">
        <div className={GRID} role="row">
          <div role="columnheader">
            <Branding />
          </div>
          {PLANS.map((plan) => (
            <div key={plan.name} role="columnheader">
              <PlanHeader {...plan} />
            </div>
          ))}
        </div>
        <div className="relative">
          {(isExpanded ? SECTIONS : PEEK).map((section) => (
            <Fragment key={section.title}>
              <div role="row" className="flex h-11 items-center border-t border-border bg-muted-secondary px-4">
                <Typography role="rowheader" variant="paragraph-bold">
                  {section.title}
                </Typography>
              </div>
              {section.rows.map((row) => (
                <FeatureRow key={row.feature} {...row} />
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
