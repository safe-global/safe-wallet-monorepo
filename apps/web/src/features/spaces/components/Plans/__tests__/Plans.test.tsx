import { fireEvent, render, renderWithUserEvent, screen, within } from '@/tests/test-utils'
import type { Subscription } from '@safe-global/store/gateway/AUTO_GENERATED/billing'
import { CONTACT_SALES_URL } from '../../../constants'
import type { PlanGroup } from '../../../hooks/billing/types'
import Plans from '../index'
import PlanStatusCard, { getCurrentBadge, _remaining, seatsTooltip } from '../PlanStatusCard'
import { buildPlanTiers } from '../planTiers'
import type { CurrentPlan, PlanSummary } from '@safe-global/views/features/spaces/components/Plans/types'
import { trackEvent } from '@/services/analytics'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'

jest.mock('@/services/analytics', () => ({
  ...jest.requireActual('@/services/analytics'),
  trackEvent: jest.fn(),
}))

const offer = (planName: string, paymentLinkId: string, price: number, billingCycle: 'month' | 'year') => ({
  paymentLinkId,
  priceId: `price_${paymentLinkId}`,
  planName,
  seats: 2,
  price,
  currency: 'eur',
  billingCycle,
  trialPeriodDays: null,
})
const STARTER: PlanGroup = {
  name: 'Starter',
  offers: [offer('Starter', 'pl_starter_m', 149, 'month'), offer('Starter', 'pl_starter_y', 1608, 'year')],
}
const BUSINESS: PlanGroup = { name: 'Business', offers: [offer('Business', 'pl_business_m', 499, 'month')] }

const subscription = (name: string, currentPrice: number) =>
  ({
    id: 'sub_1',
    status: 'active',
    plan: {
      id: `price_${name}`,
      name,
      currentPrice,
      originalPrice: null,
      currency: 'eur',
      billingCycle: 'month',
      features: [],
    },
  }) as unknown as Subscription

const current = (name: string, price: number, isTrialing: boolean, hasPaymentMethod = false): CurrentPlan => ({
  name,
  price,
  currency: 'eur',
  billingCycle: 'month',
  isTrialing,
  hasPaymentMethod,
  periodEndsAt: '2026-12-06T00:00:00Z',
})
const trialing = (daysLeft: number): PlanSummary => ({
  name: 'Business',
  status: 'trialing',
  periodEndsAt: '2026-12-06T00:00:00Z',
  daysLeft,
})
const active: PlanSummary = { name: 'Business', status: 'active', periodEndsAt: '2026-12-06T00:00:00Z', daysLeft: 20 }
const meters = { safeAccounts: { used: 6, quota: 10 }, sponsoredTxs: { used: 11, quota: 15 } }

const usageCard = (label: string) => screen.getByText(label).closest('[data-slot="card"]') as HTMLElement

describe('Plans', () => {
  it.each([
    [{ used: 6, quota: 10 }, 4],
    [{ used: 12, quota: 10 }, 0],
    [{ used: 3, quota: null }, null],
  ])('_remaining(%p) → %p', (meter, expected) => {
    expect(_remaining(meter)).toBe(expected)
  })

  it('adapts the seats tooltip to the tier and quota', () => {
    expect(seatsTooltip('Business', 10)).toMatch(/^Your Business plan covers 10 Safe accounts/)
    expect(seatsTooltip(undefined, null)).toMatch(/^Your plan covers unlimited Safe accounts/)
  })

  it.each([
    [null, undefined],
    [active, { label: 'Active', variant: 'brand' }],
    [trialing(20), { label: 'Free access · 20 days left', variant: 'brand' }],
    [trialing(14), { label: 'Free access · 14 days left', variant: 'brand' }],
    [trialing(1), { label: 'Free access · 1 day left', variant: 'warning' }],
    [trialing(7), { label: 'Free access · 7 days left', variant: 'warning' }],
    [
      { ...trialing(14), daysLeft: null },
      { label: 'Free access', variant: 'brand' },
    ],
  ])('derives the plan badge for %p', (plan, badge) => {
    expect(getCurrentBadge(plan)).toEqual(badge)
  })

  it('renders a trial with the countdown, the current plan card asking for billing details and Starter on offer', () => {
    const onManage = jest.fn()
    const onSubscribe = jest.fn()
    render(
      <Plans
        plan={trialing(14)}
        {...meters}
        tiers={buildPlanTiers([STARTER], { subscription: subscription('Business', 499), seatsQuota: 20 })}
        onManage={onManage}
        onSubscribe={onSubscribe}
        currentPlan={current('Business', 499, true)}
      />,
    )

    expect(screen.getByTestId('plan-status-badge')).toHaveTextContent('Free access · 14 days left')
    expect(
      screen.getByText(/Your free access is active until Dec 6, 2026\. Add a payment method before then/),
    ).toBeInTheDocument()
    expect(screen.getByTestId('trial-disclaimer')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Manage plan' })).not.toBeInTheDocument()
    expect(screen.getByTestId('current-plan-card')).toHaveTextContent('€499')
    expect(screen.getByText('€149')).toBeInTheDocument()
    expect(screen.queryByText('€1,608')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Add payment method' }))
    expect(onManage).toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Switch to Starter' }))
    expect(onSubscribe).toHaveBeenCalledWith({
      tier: expect.objectContaining({ name: 'Starter' }),
      option: expect.objectContaining({ paymentLinkId: 'pl_starter_m', priceId: 'price_pl_starter_m' }),
    })
    expect(
      within(screen.getByTestId('current-plan-card')).getByRole('link', { name: 'Talk to sales' }),
    ).toHaveAttribute('href', CONTACT_SALES_URL)
  })

  it('swaps the payment nudge and its button for Manage plan once a payment method is on file', () => {
    render(
      <Plans
        plan={{ ...trialing(7), hasPaymentMethod: true }}
        {...meters}
        tiers={buildPlanTiers([STARTER], { subscription: subscription('Business', 499), seatsQuota: 20 })}
        onManage={jest.fn()}
        onSubscribe={jest.fn()}
        currentPlan={current('Business', 499, true, true)}
      />,
    )

    expect(screen.getByText('Active until Dec 6, 2026 · 7 days left')).toBeInTheDocument()
    expect(screen.queryByText(/Add a payment method before then/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add payment method' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Manage plan' })).toBeInTheDocument()
    expect(screen.getByTestId('current-plan-card')).toContainElement(
      screen.getByRole('button', { name: 'Current plan' }),
    )
    expect(screen.queryByTestId('trial-disclaimer')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Switch to Starter' })).toBeInTheDocument()
  })

  it('turns the trial into a warning in its last week', () => {
    render(
      <Plans
        plan={trialing(7)}
        {...meters}
        tiers={buildPlanTiers([STARTER], { subscription: subscription('Business', 499), seatsQuota: 20 })}
        currentPlan={current('Business', 499, true)}
      />,
    )

    expect(
      screen.getByText(
        /Your free access is active until Dec 6, 2026\. Add a payment method before then or choose another plan/,
      ),
    ).toBeInTheDocument()
    expect(screen.getByTestId('plan-status-badge')).toHaveTextContent('Free access · 7 days left')
  })

  it('counts down the whole free access', () => {
    render(<PlanStatusCard plan={trialing(20)} {...meters} />)

    expect(screen.getByTestId('plan-status-badge')).toHaveTextContent('Free access · 20 days left')
  })

  it('tells a paid plan at its seat limit where the Safe accounts above it went', () => {
    render(
      <Plans
        plan={{ ...active, name: 'Starter' }}
        safeAccounts={{ used: 2, quota: 2 }}
        sponsoredTxs={meters.sponsoredTxs}
        tiers={buildPlanTiers([BUSINESS], { subscription: subscription('Starter', 149), seatsQuota: 2 })}
        currentPlan={current('Starter', 149, false)}
      />,
    )

    expect(screen.getByText('Safe accounts above the limit remain available in My accounts.')).toBeInTheDocument()
  })

  it('renders a paid plan with Manage plan in the header and Upgrade to Business on offer', () => {
    const onManage = jest.fn()
    render(
      <Plans
        plan={{ ...active, name: 'Starter' }}
        {...meters}
        canManage
        tiers={buildPlanTiers([BUSINESS], { subscription: subscription('Starter', 149), seatsQuota: 2 })}
        onManage={onManage}
        onSubscribe={jest.fn()}
        currentPlan={current('Starter', 149, false)}
      />,
    )

    expect(screen.getByTestId('plan-status-badge')).toHaveTextContent('Active')
    expect(screen.queryByText(/Safe accounts above the limit/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Upgrade to Business' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Manage plan' }))
    expect(onManage).toHaveBeenCalled()
  })

  it('hides every plan button, header included, for a viewer who cannot act on the plan', () => {
    render(
      <Plans
        plan={{ ...active, name: 'Starter' }}
        {...meters}
        tiers={buildPlanTiers([BUSINESS], { subscription: subscription('Starter', 149), seatsQuota: 2 })}
        onManage={jest.fn()}
        onSubscribe={jest.fn()}
        currentPlan={current('Starter', 149, false)}
        readOnly
      />,
    )

    expect(screen.getByTestId('current-plan-card')).toBeInTheDocument()
    expect(screen.getAllByTestId('plan-card')[0]).toHaveTextContent('Business')
    expect(screen.queryByRole('button', { name: 'Manage plan' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Upgrade to Business' })).not.toBeInTheDocument()
    expect(
      screen.getByText('Only admins can change the plan. Ask an admin to upgrade, switch or change seats.'),
    ).toBeInTheDocument()
  })

  it('keeps the read-only note away from admins', () => {
    render(
      <Plans
        plan={{ ...active, name: 'Starter' }}
        {...meters}
        tiers={buildPlanTiers([BUSINESS], { subscription: subscription('Starter', 149), seatsQuota: 2 })}
        onManage={jest.fn()}
        onSubscribe={jest.fn()}
        currentPlan={current('Starter', 149, false)}
      />,
    )

    expect(screen.queryByText(/Only admins can change the plan/)).not.toBeInTheDocument()
  })

  it('shows the current plan on its own cycle and the offered plan of the other cycle under the toggle', () => {
    const business = {
      name: 'Business',
      offers: [offer('Business', 'pl_business_5', 299, 'month'), offer('Business', 'pl_business_y', 6990, 'year')],
    }
    render(
      <Plans
        plan={active}
        {...meters}
        tiers={buildPlanTiers([business], { subscription: subscription('Business', 499), seatsQuota: 20 })}
        currentPlan={current('Business', 499, false)}
      />,
    )

    expect(screen.getByTestId('current-plan-card')).toHaveTextContent('€499')
    expect(screen.getByRole('tab', { selected: true, name: '20 Safe accounts' })).toBeInTheDocument()
    expect(screen.queryByText('€6,990')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /Yearly/ }))
    expect(screen.queryByTestId('current-plan-card')).not.toBeInTheDocument()
    expect(screen.getByText('€6,990')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Upgrade to 2 Safe accounts' })).toBeInTheDocument()
  })

  it('opens the Business trial card on the trial size and price, and still lets the user pick another size', () => {
    const business = {
      name: 'Business',
      offers: [offer('Business', 'pl_business_5', 299, 'month'), offer('Business', 'pl_business_y', 6990, 'year')],
    }
    render(
      <Plans
        plan={trialing(14)}
        {...meters}
        tiers={buildPlanTiers([business], { subscription: subscription('Business', 499), seatsQuota: 20 })}
        currentPlan={current('Business', 499, true)}
      />,
    )

    const card = screen.getByTestId('current-plan-card')
    expect(within(card).getByRole('tab', { selected: true })).toHaveAccessibleName('20 Safe accounts')
    expect(card).toHaveTextContent('€499')
    expect(card).not.toHaveTextContent('Custom')
    expect(screen.getByTestId('plan-current-badge')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add payment method' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: '2 Safe accounts' }))
    expect(screen.getByText('€299')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Switch to Business 2' })).toBeInTheDocument()
  })

  it('features the Starter card on a Starter trial and keeps Business unpriced until a size is picked', () => {
    const business = {
      name: 'Business',
      offers: [
        { ...offer('Business', 'pl_business_5', 669, 'month'), seats: 5 },
        { ...offer('Business', 'pl_business_10', 1099, 'month'), seats: 10 },
      ],
    }
    render(
      <Plans
        plan={{ ...trialing(14), name: 'Starter' }}
        {...meters}
        tiers={buildPlanTiers([STARTER, business], { subscription: subscription('Starter', 149), seatsQuota: 2 })}
        currentPlan={current('Starter', 149, true)}
      />,
    )

    expect(screen.getByTestId('current-plan-card')).toHaveTextContent('Starter')
    expect(screen.getByTestId('current-plan-card')).not.toHaveAttribute('data-hover-plan')
    const businessCard = screen.getAllByTestId('plan-card').find((card) => card.textContent?.includes('Business'))
    expect(businessCard).toHaveAttribute('data-hover-plan')
    expect(businessCard).toHaveTextContent('Custom')
  })

  it('names each seat option on its tab instead of its payment link id', () => {
    const business = {
      name: 'Business',
      offers: [
        offer('Business', 'pl_business_10', 499, 'month'),
        { ...offer('Business', 'pl_business_50', 999, 'month'), seats: 50 },
      ],
    }
    render(<Plans plan={null} {...meters} tiers={buildPlanTiers([business])} />)

    expect(screen.getByRole('tab', { name: '2 Safe accounts' })).toHaveTextContent('2 Safes')
    expect(screen.getByRole('tab', { name: '50 Safe accounts' })).toHaveTextContent('50 Safes')
    expect(screen.queryByText('pl_business_10')).not.toBeInTheDocument()
  })

  it('keeps the picked seat size when switching between monthly and yearly billing', async () => {
    const seats = (paymentLinkId: string, price: number, billingCycle: 'month' | 'year', count: number) => ({
      ...offer('Business', paymentLinkId, price, billingCycle),
      seats: count,
    })
    const business = {
      name: 'Business',
      offers: [
        seats('pl_business_5_m', 669, 'month', 5),
        seats('pl_business_20_m', 1669, 'month', 20),
        seats('pl_business_5_y', 6990, 'year', 5),
        seats('pl_business_20_y', 17430, 'year', 20),
      ],
    }
    const { user } = renderWithUserEvent(<Plans plan={null} {...meters} tiers={buildPlanTiers([business])} />)

    const pickedSize = () => screen.getByRole('tab', { selected: true, name: /Safe accounts$/ })

    await user.click(screen.getByRole('tab', { name: '20 Safe accounts' }))
    expect(pickedSize()).toHaveAccessibleName('20 Safe accounts')

    await user.click(screen.getByRole('tab', { name: /Yearly/ }))
    expect(pickedSize()).toHaveAccessibleName('20 Safe accounts')
    expect(screen.getByText('€17,430')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /Monthly/ }))
    expect(pickedSize()).toHaveAccessibleName('20 Safe accounts')
    expect(screen.getByText('€1,669')).toBeInTheDocument()
  })

  it('flags an exhausted meter', () => {
    render(
      <Plans
        plan={active}
        safeAccounts={{ used: 20, quota: 20 }}
        sponsoredTxs={{ used: 3, quota: 15 }}
        tiers={buildPlanTiers([])}
      />,
    )

    expect(screen.getByTestId('meter-exhausted')).toHaveTextContent('0 / 20')
    // Only the dot flags the exhausted meter; the number keeps the regular colour, as designed.
    expect(screen.getAllByTestId('meter-left')[0]).not.toHaveClass('text-destructive')
  })

  it('says sponsored transactions start with the paid plan on a trial that grants none', () => {
    render(
      <Plans
        plan={trialing(14)}
        safeAccounts={meters.safeAccounts}
        sponsoredTxs={{ used: 0, quota: 0 }}
        tiers={buildPlanTiers([])}
      />,
    )

    expect(screen.getByTestId('meter-notice')).toHaveTextContent('Starts with your paid plan')
    expect(screen.queryByTestId('meter-exhausted')).not.toBeInTheDocument()
  })

  it.each([
    ['what is left of its quota', { used: 11, quota: 50 }, '39 / 50'],
    ['an unlimited quota', { used: 11, quota: null }, 'Unlimited'],
  ])('shows a trial that keeps its sponsored transactions %s', (_, sponsoredTxs, count) => {
    render(<PlanStatusCard plan={trialing(14)} safeAccounts={meters.safeAccounts} sponsoredTxs={sponsoredTxs} />)

    expect(usageCard('Sponsored transactions available')).toHaveTextContent(count)
    expect(screen.queryByTestId('meter-notice')).not.toBeInTheDocument()
    expect(screen.queryByTestId('meter-exhausted')).not.toBeInTheDocument()
  })

  it('shows a dash instead of the paid-plan notice on a trial whose sponsored transactions meter is unknown', () => {
    render(<PlanStatusCard plan={trialing(14)} safeAccounts={meters.safeAccounts} sponsoredTxs={null} />)

    expect(within(usageCard('Sponsored transactions available')).getByText('—')).toBeInTheDocument()
    expect(screen.queryByTestId('meter-notice')).not.toBeInTheDocument()
  })

  it('flags the sponsored transactions of a trial as exhausted once its quota is used up', () => {
    render(
      <PlanStatusCard plan={trialing(14)} safeAccounts={meters.safeAccounts} sponsoredTxs={{ used: 50, quota: 50 }} />,
    )

    expect(screen.getByTestId('meter-exhausted')).toHaveTextContent('0 / 50')
    expect(screen.queryByTestId('meter-notice')).not.toBeInTheDocument()
  })

  it('shows the locked state and sells an offered plan when the Workspace has none', () => {
    const onSubscribe = jest.fn()
    render(
      <Plans
        plan={null}
        safeAccounts={null}
        sponsoredTxs={{ used: 0, quota: null }}
        tiers={buildPlanTiers([STARTER])}
        onSubscribe={onSubscribe}
      />,
    )

    expect(screen.getByText('No active plan')).toBeInTheDocument()
    expect(screen.getByText(/Your Workspace is locked until you choose a plan/)).toBeInTheDocument()
    expect(within(usageCard('Safe accounts available')).getByText('—')).toBeInTheDocument()
    expect(within(usageCard('Sponsored transactions available')).getByText('Unlimited')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Add payment method|Manage plan/ })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Continue with Starter' }))
    expect(onSubscribe).toHaveBeenCalledWith({
      tier: expect.objectContaining({ name: 'Starter' }),
      option: expect.objectContaining({ paymentLinkId: 'pl_starter_m', priceId: 'price_pl_starter_m' }),
    })
  })

  it.each([
    [1, 'Active until Dec 6, 2026 · 1 day left'],
    [null, 'Active until Dec 6, 2026.'],
  ])('words a trial with a card and %p days left as "%s"', (daysLeft, text) => {
    render(<PlanStatusCard plan={{ ...trialing(7), daysLeft, hasPaymentMethod: true }} {...meters} />)

    expect(screen.getByText(text)).toBeInTheDocument()
  })

  it('offers the yearly saving on a monthly card and states it on the yearly one', () => {
    render(<Plans plan={null} {...meters} tiers={buildPlanTiers([STARTER])} onSubscribe={jest.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Save €180 (10.1%) with yearly' }))

    expect(screen.getByRole('tab', { name: 'Yearly' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('plan-yearly-saving')).toHaveTextContent('Save €180 (10.1%) vs monthly')
  })

  describe('tracking', () => {
    beforeEach(() => jest.clearAllMocks())

    it.each([
      ['Add payment method', current('Business', 499, true), 'add_payment_method', 'business', true],
      ['Switch to Starter', current('Business', 499, true), 'switch_plan', 'starter', false],
    ])('counts the "%s" button as a plan pick', (name, currentPlan, cta, targetPlan, isCurrent) => {
      render(
        <Plans
          plan={trialing(14)}
          {...meters}
          tiers={buildPlanTiers([STARTER], { subscription: subscription('Business', 499), seatsQuota: 20 })}
          onManage={jest.fn()}
          onSubscribe={jest.fn()}
          currentPlan={currentPlan}
        />,
      )

      fireEvent.click(screen.getByRole('button', { name }))
      expect(trackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.PLAN_CTA_CLICKED, {
        'Target Plan': targetPlan,
        Seats: isCurrent ? 20 : 2,
        'Billing Period': 'monthly',
        CTA: cta,
        'Plan Is Current': isCurrent,
        Location: 'plans_page',
      })
    })
  })

  it.each([
    ['the plan card', 'current-plan-card', 'talk_to_sales'],
    ['the sales prompt', 'plans-sales-prompt', 'sales_prompt'],
  ])('counts Talk to sales on %s as a Plans click', (_, testId, label) => {
    jest.clearAllMocks()
    render(
      <Plans
        plan={trialing(14)}
        {...meters}
        tiers={buildPlanTiers([STARTER], { subscription: subscription('Business', 499), seatsQuota: 20 })}
        currentPlan={current('Business', 499, true)}
      />,
    )

    fireEvent.click(within(screen.getByTestId(testId)).getByRole('link', { name: 'Talk to sales' }))
    expect(trackEvent).toHaveBeenCalledWith(
      { ...SAFE_PRO_EVENTS.PLANS_CLICKED, label },
      { CTA: label, Location: 'plans_page' },
    )
  })

  it('expands and counts the compare table from the catalog link', () => {
    jest.clearAllMocks()
    render(<Plans plan={null} {...meters} tiers={buildPlanTiers([STARTER])} />)

    fireEvent.click(screen.getByRole('link', { name: 'Compare all features' }))

    expect(screen.getByRole('button', { name: 'Compare all features' })).toHaveAttribute('aria-expanded', 'true')
    expect(trackEvent).toHaveBeenCalledWith(
      { ...SAFE_PRO_EVENTS.PLANS_CLICKED, label: 'compare_features' },
      { CTA: 'compare_features', Location: 'plans_page' },
    )
  })

  it('keeps the Stripe portal reachable for a lapsed subscription', () => {
    render(<Plans plan={null} {...meters} tiers={buildPlanTiers([STARTER])} canManage onManage={jest.fn()} />)

    expect(screen.getByRole('button', { name: 'Manage plan' })).toBeInTheDocument()
  })
})
