import type { Subscription } from '@safe-global/store/gateway/AUTO_GENERATED/billing'
import type { PlanGroup, PlanOffer } from '../../../hooks/billing/types'
import { ENTERPRISE_TIER } from '@safe-global/views/features/spaces/components/Plans/planCatalog'
import {
  buildPlanTiers,
  claimTiers,
  defaultTrialSize,
  getBestYearlySaving,
  getFittingSize,
  getPlanSizes,
  getCatalogTiers,
  getCardSaving,
  getChangeDirection,
  getPlanCta,
  getPlanPrice,
  pickSeatOption,
  _offersToTiers,
  seatsLabel,
  _subscriptionToTier,
  toCurrentPlan,
  trialFeaturesOf,
  trialSizes,
} from '../planTiers'
import type {
  CurrentPlan,
  PlanSeatOption,
  PlanSummary,
  PlanTier,
  TrialSize,
} from '@safe-global/views/features/spaces/components/Plans/types'

const offer = (overrides: Partial<PlanOffer> & Pick<PlanOffer, 'paymentLinkId' | 'planName'>): PlanOffer => ({
  priceId: `price_${overrides.paymentLinkId}`,
  seats: 10,
  price: 499,
  currency: 'eur',
  billingCycle: 'month',
  trialPeriodDays: null,
  ...overrides,
})

const BUSINESS: PlanGroup = {
  name: 'Business',
  offers: [
    offer({ paymentLinkId: 'b10m', planName: 'Business' }),
    offer({ paymentLinkId: 'b50m', planName: 'Business', seats: 50, price: 999 }),
    offer({ paymentLinkId: 'b10y', planName: 'Business', price: 5389, billingCycle: 'year' }),
  ],
}
const STARTER: PlanGroup = {
  name: 'Starter',
  offers: [offer({ paymentLinkId: 's2m', planName: 'Starter', seats: 2, price: 149 })],
}
const STARTER_TRIAL: PlanGroup = {
  name: 'Starter',
  offers: [offer({ paymentLinkId: 's2m', planName: 'Starter', seats: 2, price: 149, trialPeriodDays: 60 })],
}
const BUSINESS_TRIAL: PlanGroup = {
  name: 'Business',
  offers: [offer({ paymentLinkId: 'b10m', planName: 'Business', trialPeriodDays: 60 })],
}

const subscription = (plan: Partial<Subscription['plan']> = {}): Subscription =>
  ({
    id: 'sub_1',
    status: 'active',
    plan: {
      id: 'price_b10m',
      name: 'Business',
      currentPrice: 499,
      originalPrice: null,
      currency: 'eur',
      billingCycle: 'month',
      features: [],
      ...plan,
    },
  }) as unknown as Subscription

const businessPlan: CurrentPlan = {
  name: 'Business',
  price: 499,
  currency: 'eur',
  billingCycle: 'month',
  isTrialing: false,
  periodEndsAt: null,
}

describe('planTiers', () => {
  it.each([
    [10, '10 Safe accounts'],
    ['unlimited', 'Unlimited Safe accounts'],
    [null, 'Safe accounts'],
  ] as const)('labels seats %p as %p', (seats, label) => {
    expect(seatsLabel(seats)).toBe(label)
  })

  it('splits a plan into one tier per cycle and prices the yearly option against twelve monthly payments', () => {
    const [monthly, yearly] = _offersToTiers([BUSINESS])

    expect(monthly).toMatchObject({ id: 'Business-month', billingCycle: 'month', features: [] })
    expect(monthly.options.map((option) => [option.paymentLinkId, option.label, option.price])).toEqual([
      ['b10m', '10 Safe accounts', 499],
      ['b50m', '50 Safe accounts', 999],
    ])
    expect(yearly.options).toEqual([
      {
        paymentLinkId: 'b10y',
        priceId: 'price_b10y',
        label: '10 Safe accounts',
        seats: 10,
        price: 5389,
        originalPrice: 499 * 12,
      },
    ])
  })

  it('rebuilds the current plan card from the subscription and the seats entitlement', () => {
    expect(_subscriptionToTier(subscription(), 20)).toMatchObject({
      id: 'current',
      name: 'Business',
      isCurrent: true,
      options: [{ paymentLinkId: null, priceId: 'price_b10m', label: '20 Safe accounts', price: 499 }],
      features: [],
    })
    expect(_subscriptionToTier(subscription({ features: ['Custom perk'] }), null)).toMatchObject({
      options: [expect.objectContaining({ label: 'Unlimited Safe accounts' })],
      features: ['Custom perk'],
    })
    expect(_subscriptionToTier(subscription({ name: 'Enterprise' }), null)).toMatchObject({
      features: ENTERPRISE_TIER.features,
      copy: ENTERPRISE_TIER.copy,
    })
    expect(_subscriptionToTier(subscription({ name: null }), undefined)).toMatchObject({
      name: 'Safe Pro',
      options: [expect.objectContaining({ label: 'Safe accounts' })],
    })
  })

  it('takes the current seats from the subscription tag before the entitlements quota', () => {
    const plan: PlanSummary = { name: 'Business', status: 'active', periodEndsAt: null, daysLeft: null }
    const tagged = { ...subscription(), metadata: { FEATURE_SAFE_SEATS: '5' } } as unknown as Subscription
    expect(_subscriptionToTier(tagged, 10).options[0]).toMatchObject({ label: '5 Safe accounts', seats: 5 })
    expect(toCurrentPlan(tagged, plan, false, 10).seatsLabel).toBe('5 Safe accounts')
    expect(toCurrentPlan(subscription(), plan, false, 10).seatsLabel).toBe('10 Safe accounts')
  })

  it('orders the offered plans, the current plan and the static Enterprise card', () => {
    const withCurrent = buildPlanTiers([STARTER], { subscription: subscription(), seatsQuota: 20 })
    expect(withCurrent.map((tier) => [tier.name, tier.isCurrent ?? false])).toEqual([
      ['Starter', false],
      ['Business', true],
      ['Enterprise', false],
    ])

    expect(buildPlanTiers([BUSINESS, STARTER]).map((tier) => tier.name)).toEqual([
      'Starter',
      'Business',
      'Business',
      'Enterprise',
    ])
  })

  it('folds the other seat sizes of the current plan into its card and drops its duplicate cards', () => {
    const tiers = buildPlanTiers([BUSINESS, STARTER], {
      subscription: subscription({ id: 'price_b20m' }),
      seatsQuota: 20,
    })

    expect(tiers.map((tier) => [tier.name, tier.billingCycle, tier.isCurrent ?? false])).toEqual([
      ['Starter', 'month', false],
      ['Business', 'year', false],
      ['Business', 'month', true],
      ['Enterprise', null, false],
    ])
    const business = tiers[2]
    expect(business.currentPriceId).toBe('price_b20m')
    expect(business.options.map((option) => [option.priceId, option.seats, option.paymentLinkId])).toEqual([
      ['price_b10m', 10, 'b10m'],
      ['price_b20m', 20, null],
      ['price_b50m', 50, 'b50m'],
    ])
  })

  it('turns another seat size of the current plan into a change, and the current one into the current plan', () => {
    const [, business] = buildPlanTiers([BUSINESS], {
      subscription: subscription({ id: 'price_b20m' }),
      seatsQuota: 20,
    })
    const [smaller, current, bigger] = business.options

    expect(getPlanCta({ tier: business, option: current }, businessPlan)).toEqual({
      kind: 'current',
      label: 'Current plan',
    })
    expect(getPlanCta({ tier: business, option: bigger }, { ...businessPlan, price: 499 })).toEqual({
      kind: 'change',
      direction: 'upgrade',
      label: 'Upgrade to 50 Safe accounts',
    })
    expect(getPlanCta({ tier: business, option: smaller }, { ...businessPlan, price: 999 })).toEqual({
      kind: 'change',
      direction: 'downgrade',
      label: 'Switch to 10 Safe accounts',
    })
  })

  it('words the same plan on the other billing cycle by seats, like the current card', () => {
    const tiers = buildPlanTiers([BUSINESS], { subscription: subscription({ id: 'price_b20m' }), seatsQuota: 20 })
    const yearly = tiers.find((tier) => tier.billingCycle === 'year')!
    expect(yearly).toMatchObject({ name: 'Business', billingCycle: 'year' })
    expect(yearly.isCurrent).toBeFalsy()

    expect(getPlanCta({ tier: yearly, option: yearly.options[0] }, businessPlan)).toEqual({
      kind: 'change',
      direction: 'downgrade',
      label: 'Switch to 10 Safe accounts',
    })
    expect(getPlanCta({ tier: yearly, option: yearly.options[0] }, { ...businessPlan, price: 149 })).toEqual({
      kind: 'change',
      direction: 'upgrade',
      label: 'Upgrade to 10 Safe accounts',
    })
  })

  it('tells an upgrade from a downgrade by monthly-equivalent price', () => {
    const [monthly, yearly] = _offersToTiers([BUSINESS])
    const pickOf = (tier: typeof monthly, index: number) => ({ tier, option: tier.options[index] })

    expect(getChangeDirection({ ...businessPlan, price: 149 }, pickOf(monthly, 0))).toBe('upgrade')
    expect(getChangeDirection({ ...businessPlan, price: 999 }, pickOf(monthly, 0))).toBe('downgrade')
    expect(getChangeDirection(businessPlan, pickOf(monthly, 0))).toBe('change')
    expect(getChangeDirection(businessPlan, pickOf(yearly, 0))).toBe('downgrade')
    expect(getChangeDirection(undefined, pickOf(monthly, 0))).toBe('change')
  })

  it('picks the card CTA from the plan in force', () => {
    const [starter, current, enterprise] = buildPlanTiers([STARTER], { subscription: subscription(), seatsQuota: 20 })
    const pick = (tier: typeof starter) => ({ tier, option: tier.options[0] })

    expect(getPlanCta(pick(current), businessPlan)).toEqual({ kind: 'current', label: 'Current plan' })
    expect(getPlanCta(pick(current), { ...businessPlan, isTrialing: true })).toEqual({
      kind: 'billing',
      label: 'Add payment method',
    })
    expect(getPlanCta(pick(current), { ...businessPlan, isTrialing: true, hasPaymentMethod: true })).toEqual({
      kind: 'current',
      label: 'Current plan',
    })
    expect(getPlanCta(pick(starter), businessPlan)).toEqual({
      kind: 'change',
      direction: 'downgrade',
      label: 'Switch to Starter',
    })
    expect(getPlanCta(pick(starter), { ...businessPlan, name: 'Free', price: 49 })).toEqual({
      kind: 'change',
      direction: 'upgrade',
      label: 'Upgrade to Starter',
    })
    expect(getPlanCta(pick(starter), undefined)).toEqual({ kind: 'subscribe', label: 'Continue with Starter' })
    expect(getPlanCta(pick(enterprise), businessPlan)).toEqual({ kind: 'sales', label: 'Talk to sales' })
  })

  it('leads the claim card with the seat count and then the plan’s own selling points', () => {
    const [starter, business] = claimTiers([BUSINESS_TRIAL, STARTER_TRIAL])

    expect(starter.features[0]).toBe('2 Safe accounts')
    expect(business.features).toEqual(['10 Safe accounts'])
    expect(business.options[0].seats).toBe(10)
  })

  it('takes the selling points Stripe carries, per offer and for the current plan', () => {
    const stripeBusiness: PlanGroup = {
      name: 'Business',
      offers: [offer({ paymentLinkId: 'b10m', planName: 'Business', features: ['From Stripe', 'In order'] })],
    }
    const [tier] = _offersToTiers([stripeBusiness])
    expect(tier.features).toEqual(['From Stripe', 'In order'])
    expect(tier.options[0].features).toEqual(['From Stripe', 'In order'])

    const tagged = {
      ...subscription({ id: 'price_b20m' }),
      metadata: { planDescriptions: JSON.stringify(['Sub perk']) },
    } as unknown as Subscription
    expect(_subscriptionToTier(tagged, 20).features).toEqual(['Sub perk'])

    const [merged] = buildPlanTiers([stripeBusiness], {
      subscription: subscription({ id: 'price_b20m' }),
      seatsQuota: 20,
    })
    expect(merged.isCurrent).toBe(true)
    expect(merged.features).toEqual(['From Stripe', 'In order'])
  })
})

const option = (overrides: Partial<PlanSeatOption> = {}): PlanSeatOption => ({
  paymentLinkId: 'pl_b20m',
  priceId: 'price_b20m',
  label: '20 Safe accounts',
  seats: 20,
  price: 1669,
  originalPrice: null,
  ...overrides,
})

const tier = (overrides: Partial<PlanTier> = {}): PlanTier => ({
  id: 'Business-month',
  name: 'Business',
  currency: 'eur',
  billingCycle: 'month',
  options: [option()],
  features: [],
  ...overrides,
})

const currentPlan = (overrides: Partial<CurrentPlan> = {}): CurrentPlan => ({
  name: 'Business',
  price: 1669,
  currency: 'eur',
  billingCycle: 'month',
  isTrialing: false,
  periodEndsAt: null,
  ...overrides,
})

const currentBusiness = tier({ id: 'current', isCurrent: true, currentPriceId: 'price_b20m' })

describe('getPlanCta on a card', () => {
  it('shows the plan in force as the greyed-out current plan', () => {
    expect(getPlanCta({ tier: currentBusiness, option: option() }, currentPlan())).toEqual({
      kind: 'current',
      label: 'Current plan',
    })
    expect(
      getPlanCta(
        { tier: currentBusiness, option: option() },
        currentPlan({ isTrialing: true, hasPaymentMethod: true }),
      ),
    ).toEqual({ kind: 'current', label: 'Current plan' })
  })

  it('asks for a payment method during free access without one', () => {
    expect(getPlanCta({ tier: currentBusiness, option: option() }, currentPlan({ isTrialing: true }))).toEqual({
      kind: 'billing',
      label: 'Add payment method',
    })
  })

  it('keeps the upgrade and switch wording of the launch cards', () => {
    const starter = tier({
      id: 'Starter-month',
      name: 'Starter',
      options: [option({ priceId: 'price_s2m', price: 189 })],
    })
    expect(getPlanCta({ tier: starter, option: starter.options[0] }, currentPlan())).toMatchObject({
      kind: 'change',
      label: 'Switch to Starter',
    })
    expect(getPlanCta({ tier: tier(), option: option() }, currentPlan({ name: 'Starter', price: 189 }))).toMatchObject({
      kind: 'change',
      label: 'Upgrade to Business',
    })
  })

  it('words a move to the other billing cycle at the same Safe count by the cycle', () => {
    const yearly = tier({
      id: 'Business-year',
      billingCycle: 'year',
      options: [option({ priceId: 'price_b20y', price: 17_990 })],
    })
    const inForce = currentPlan({ seatsLabel: '20 Safe accounts' })

    expect(getPlanCta({ tier: yearly, option: yearly.options[0] }, inForce)).toMatchObject({
      kind: 'change',
      label: 'Switch to yearly',
    })
    expect(
      getPlanCta({ tier: yearly, option: option({ label: '5 Safe accounts', price: 7190 }) }, inForce),
    ).toMatchObject({ kind: 'change', label: 'Switch to 5 Safe accounts' })
  })

  it('words every move off a trial as a switch to the named size, never as an upgrade', () => {
    const business = tier({
      id: 'current',
      isCurrent: true,
      currentPriceId: 'price_b5m',
      options: [
        option({ priceId: 'price_b5m', paymentLinkId: null, label: '5 Safe accounts', seats: 5, price: 669 }),
        option({ priceId: 'price_b10m', paymentLinkId: 'pl_b10m', label: '10 Safe accounts', seats: 10, price: 999 }),
      ],
    })
    const starter = tier({ id: 'Starter-month', name: 'Starter', options: [option({ seats: 2, price: 189 })] })
    const trial = currentPlan({ isTrialing: true, price: 669, seatsLabel: '5 Safe accounts' })

    expect(getPlanCta({ tier: business, option: business.options[1] }, trial)).toMatchObject({
      kind: 'change',
      direction: 'upgrade',
      label: 'Switch to Business 10',
    })
    expect(getPlanCta({ tier: starter, option: starter.options[0] }, trial)).toMatchObject({
      kind: 'change',
      label: 'Switch to Starter',
    })
    expect(getPlanCta({ tier: business, option: business.options[0] }, trial)).toEqual({
      kind: 'billing',
      label: 'Add payment method',
    })
  })

  it('names the picked size when there is no plan to change', () => {
    const business = tier({ options: [option({ seats: 5, label: '5 Safe accounts' }), option()] })

    expect(getPlanCta({ tier: business, option: business.options[0] }, undefined)).toEqual({
      kind: 'subscribe',
      label: 'Continue with Business 5',
    })
    expect(getPlanCta({ tier: tier(), option: option() }, undefined)).toEqual({
      kind: 'subscribe',
      label: 'Continue with Business',
    })
  })

  it('sends Enterprise to sales, or to the account team once it is the plan in force', () => {
    expect(getPlanCta({ tier: ENTERPRISE_TIER, option: ENTERPRISE_TIER.options[0] }, currentPlan())).toEqual({
      kind: 'sales',
      label: 'Talk to sales',
    })
    const currentEnterprise = tier({ id: 'current', name: 'Enterprise', isCurrent: true, currentPriceId: 'price_b20m' })
    expect(getPlanCta({ tier: currentEnterprise, option: option() }, currentPlan({ name: 'Enterprise' }))).toEqual({
      kind: 'account-team',
      label: 'Change via your account team',
    })
  })

  it('asks a custom Enterprise plan on a free period without a card for a payment method', () => {
    const currentEnterprise = tier({ id: 'current', name: 'Enterprise', isCurrent: true, currentPriceId: 'price_e35m' })
    const pick = { tier: currentEnterprise, option: option({ priceId: 'price_e35m', paymentLinkId: null }) }

    expect(getPlanCta(pick, currentPlan({ name: 'Enterprise', isTrialing: true }))).toEqual({
      kind: 'billing',
      label: 'Add payment method',
    })
    expect(getPlanCta(pick, currentPlan({ name: 'Enterprise', isTrialing: true, hasPaymentMethod: true }))).toEqual({
      kind: 'account-team',
      label: 'Change via your account team',
    })
  })
})

describe('getPlanPrice', () => {
  it('shows the monthly total', () => {
    expect(getPlanPrice(tier(), option({ price: 669 }))).toEqual({
      headline: '€669',
      suffix: '/mo',
    })
  })

  it('shows the yearly total on a yearly offer', () => {
    expect(getPlanPrice(tier({ billingCycle: 'year' }), option({ price: 17_424 }))).toEqual({
      headline: '€17,424',
      suffix: '/yr',
    })
  })

  it('shows custom pricing without a price', () => {
    expect(getPlanPrice(ENTERPRISE_TIER, ENTERPRISE_TIER.options[0])).toEqual({
      headline: 'Custom',
      suffix: 'Annual term',
    })
  })
})

describe('getCardSaving', () => {
  const yearlyTier = tier({
    id: 'Business-year',
    billingCycle: 'year',
    options: [option({ price: 17_990, originalPrice: 20_028 })],
  })

  it('shows a yearly card its own saving', () => {
    expect(getCardSaving(yearlyTier, yearlyTier.options[0], undefined)).toEqual({
      amount: '€2,038',
      percent: '10.2%',
    })
  })

  it('takes the monthly price from the current plan card when the offers leave it out', () => {
    const yearlyWithoutReference = option({ price: 17_990, originalPrice: null })
    const currentMonthly = tier({ id: 'current', isCurrent: true, options: [option({ price: 1669 })] })

    expect(getCardSaving(yearlyTier, yearlyWithoutReference, currentMonthly)).toEqual({
      amount: '€2,038',
      percent: '10.2%',
    })
  })

  it('shows a monthly card what the same Safe count saves yearly', () => {
    expect(getCardSaving(tier(), option(), yearlyTier)).toEqual({ amount: '€2,038', percent: '10.2%' })
    expect(getCardSaving(tier(), option({ label: '5 Safe accounts' }), yearlyTier)).toBeUndefined()
    expect(getCardSaving(tier(), option({ price: 1000 }), yearlyTier)).toBeUndefined()
  })
})

describe('getBestYearlySaving', () => {
  const monthly = tier({
    options: [option({ label: '5 Safe accounts', price: 669 }), option({ label: '20 Safe accounts', price: 1669 })],
  })

  it('names the largest saving of any size', () => {
    const yearly = tier({
      id: 'Business-year',
      billingCycle: 'year',
      options: [
        option({ label: '5 Safe accounts', price: 7_628 }),
        option({ label: '20 Safe accounts', price: 17_990 }),
      ],
    })

    expect(getBestYearlySaving(monthly, yearly)).toBe('10.2%')
  })

  it('names nothing without a cheaper yearly price', () => {
    const pricier = tier({ id: 'Business-year', billingCycle: 'year', options: [option({ price: 30_000 })] })

    expect(getBestYearlySaving(monthly, undefined)).toBeUndefined()
    expect(getBestYearlySaving(monthly, pricier)).toBeUndefined()
  })
})

describe('getPlanSizes and getFittingSize', () => {
  const starter = tier({
    id: 'Starter-month',
    name: 'Starter',
    options: [option({ label: '2 Safe accounts', seats: 2 })],
  })
  const business = tier({
    options: [option({ label: '20 Safe accounts', seats: 20 }), option({ label: '5 Safe accounts', seats: 5 })],
  })
  const yearlyBusiness = tier({ id: 'Business-year', billingCycle: 'year', options: [option()] })
  const sizes = getPlanSizes([starter, business, yearlyBusiness], 'month')

  it('lists the sizes of every plan on the cycle, smallest first, each with its plan', () => {
    expect(sizes.map(({ tier, option }) => `${tier.name} ${option.seats}`)).toEqual([
      'Starter 2',
      'Business 5',
      'Business 20',
    ])
    expect(getPlanSizes([starter, business, yearlyBusiness], 'year').map(({ option }) => option.seats)).toEqual([20])
  })

  it('keeps a size two plans share on the first plan', () => {
    const twin = tier({ id: 'Other-month', name: 'Other', options: [option({ label: '2 Safe accounts', seats: 2 })] })

    expect(getPlanSizes([starter, twin], 'month')).toEqual([{ tier: starter, option: starter.options[0] }])
  })

  it('picks the smallest size that holds the Safes, the largest when none does', () => {
    expect(getFittingSize(sizes, 1)?.option.seats).toBe(2)
    expect(getFittingSize(sizes, 3)?.option.seats).toBe(5)
    expect(getFittingSize(sizes, 5)?.option.seats).toBe(5)
    expect(getFittingSize(sizes, 40)?.option.seats).toBe(20)
    expect(getFittingSize(sizes, undefined)?.option.seats).toBe(2)
    expect(getFittingSize([], 3)).toBeUndefined()
  })
})

describe('getCatalogTiers', () => {
  it('drops the static Enterprise card only when Enterprise is the plan in force', () => {
    const currentEnterprise = tier({ id: 'current', name: 'Enterprise', isCurrent: true })

    expect(getCatalogTiers([currentEnterprise, ENTERPRISE_TIER])).toEqual([currentEnterprise])
    expect(getCatalogTiers([currentBusiness, ENTERPRISE_TIER])).toEqual([currentBusiness, ENTERPRISE_TIER])
  })
})

describe('pickSeatOption', () => {
  const five = option({ priceId: 'price_b5m', label: '5 Safe accounts', seats: 5 })
  const ten = option({ priceId: 'price_b10m', label: '10 Safe accounts', seats: 10 })
  const monthly = tier({ options: [five, ten] })

  it('opens on the pick, then the price in force, then the Safe count in force, then the first option', () => {
    expect(pickSeatOption(monthly, undefined, '10 Safe accounts')).toBe(ten)
    expect(pickSeatOption({ ...monthly, currentPriceId: 'price_b10m' })).toBe(ten)
    expect(pickSeatOption(monthly, currentPlan({ billingCycle: 'year', seatsLabel: '10 Safe accounts' }))).toBe(ten)
    expect(pickSeatOption(monthly, currentPlan({ name: 'Starter', seatsLabel: '10 Safe accounts' }))).toBe(five)
  })
})

describe('trialSizes', () => {
  it('lists each monthly trial option smallest first, with the plan it belongs to', () => {
    const starter: PlanGroup = {
      name: 'Starter',
      offers: [offer({ paymentLinkId: 's2m', planName: 'Starter', seats: 2, price: 189, copy: { subtitle: 'Small' } })],
    }
    const business: PlanGroup = {
      name: 'Business',
      offers: [
        offer({ paymentLinkId: 'b20m', planName: 'Business', seats: 20, price: 1669 }),
        offer({ paymentLinkId: 'b5m', planName: 'Business', seats: 5, price: 669 }),
        offer({ paymentLinkId: 'b5y', planName: 'Business', seats: 5, billingCycle: 'year' }),
      ],
    }

    expect(trialSizes([business, starter])).toEqual([
      { paymentLinkId: 's2m', seats: 2, planName: 'Starter', subtitle: 'Small', monthlyPrice: 189, currency: 'eur' },
      { paymentLinkId: 'b5m', seats: 5, planName: 'Business', subtitle: undefined, monthlyPrice: 669, currency: 'eur' },
      {
        paymentLinkId: 'b20m',
        seats: 20,
        planName: 'Business',
        subtitle: undefined,
        monthlyPrice: 1669,
        currency: 'eur',
      },
    ])
  })

  it('skips an option without a seat count, which no size tab can name', () => {
    const plan: PlanGroup = {
      name: 'Business',
      offers: [offer({ paymentLinkId: 'bxm', planName: 'Business', seats: null })],
    }

    expect(trialSizes([plan])).toEqual([])
  })
})

describe('defaultTrialSize', () => {
  const size = (planName: string, seats: number): TrialSize => ({
    paymentLinkId: `${planName}_${seats}`,
    seats,
    planName,
    monthlyPrice: 100,
    currency: 'eur',
  })

  it('opens on the smallest Business size, not on the smaller Starter', () => {
    const sizes = [size('Starter', 2), size('Business', 5), size('Business', 10), size('Business', 20)]

    expect(defaultTrialSize(sizes)).toBe(sizes[1])
  })

  it('opens on the smallest size when no Business size is on offer', () => {
    const sizes = [size('Starter', 2)]

    expect(defaultTrialSize(sizes)).toBe(sizes[0])
  })

  it('opens on the smallest Business size when Business offers only larger sizes', () => {
    const sizes = [size('Business', 10), size('Business', 20)]

    expect(defaultTrialSize(sizes)).toBe(sizes[0])
  })

  it('has no size to open on when nothing is on offer', () => {
    expect(defaultTrialSize([])).toBeUndefined()
  })
})

describe('trialFeaturesOf', () => {
  it('greys out the Business-only rows on Starter', () => {
    const features = trialFeaturesOf('Starter')

    expect(features.length).toBeGreaterThan(0)
    expect(features.find((feature) => feature.label === 'Policies')).toEqual({ label: 'Policies', included: false })
  })

  it('includes every row on Business', () => {
    expect(trialFeaturesOf('Business').every((feature) => feature.included)).toBe(true)
  })

  it('promises nothing for a plan the catalog does not describe', () => {
    expect(trialFeaturesOf('Enterprise Plus')).toEqual([])
  })
})
