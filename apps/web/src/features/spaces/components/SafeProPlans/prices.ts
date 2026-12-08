import type { TrialPlan } from '@safe-global/views/features/safe-pro-plans/components/SafeProPlans/SafeProPlans'

// TODO(safe-pro): copied from safe.global/pricing; read from /v1/billing/trial-plans once it serves signed-out visitors.
export const SAFE_PRO_TRIAL_PLANS: TrialPlan[] = [
  {
    name: 'Starter',
    subtitle: 'Coordinate your team with a shared home for your Safes and transactions.',
    options: [{ seats: 2, price: { month: 189, year: 1990 } }],
  },
  {
    name: 'Business',
    subtitle: 'Scale with control. Delegate daily operations with hands-on help.',
    options: [
      { seats: 5, price: { month: 669, year: 7190 } },
      { seats: 10, price: { month: 999, year: 10790 } },
      { seats: 20, price: { month: 1669, year: 17990 } },
    ],
  },
]

export const SAFE_PRO_CURRENCY = 'eur'
export const SAFE_PRO_TRIAL_DAYS = 14
