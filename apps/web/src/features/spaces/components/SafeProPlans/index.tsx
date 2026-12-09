import { useState } from 'react'
import {
  SafeProPlans as SafeProPlansView,
  type TryForFreeChoice,
} from '@safe-global/views/features/safe-pro-plans/components/SafeProPlans/SafeProPlans'
import {
  COMPARE_SECTIONS,
  ENTERPRISE_TIER,
  type CompareSection,
} from '@safe-global/views/features/spaces/components/Plans/planCatalog'
import { useDarkMode } from '@/hooks/useDarkMode'
import SafeProLockup from '@/public/images/safe-pro/safe-pro-lockup.svg'
import SafeProLockupDark from '@/public/images/safe-pro/safe-pro-lockup-dark.svg'
import { AppRoutes } from '@/config/routes'
import { trackEvent } from '@/services/analytics'
import { useTrackOnce } from '@/services/analytics/useTrackOnce'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { BillingPeriod, MixpanelEventParams, PlanCtaKind, PlanLocation } from '@/services/analytics/mixpanel-events'
import { takePlansEntry } from '../../public/services/planSelection'
import { CONTACT_SALES_URL } from '../../constants'
import { SAFE_PRO_CURRENCY, SAFE_PRO_TRIAL_DAYS, SAFE_PRO_TRIAL_PLANS } from './prices'

export const SIGN_IN_URL = `${AppRoutes.welcome.spaces}?from=upsell`

const isComingSoon = (section: CompareSection) => section.rows.every((row) => row.isComingSoon)
const SECTIONS = [
  ...COMPARE_SECTIONS.filter((section) => !isComingSoon(section)),
  ...COMPARE_SECTIONS.filter(isComingSoon),
]

const trackTryForFree = ({ plan, billingCycle, seats }: TryForFreeChoice) =>
  trackEvent(SAFE_PRO_EVENTS.PLAN_CTA_CLICKED, {
    [MixpanelEventParams.TARGET_PLAN]: plan.toLowerCase(),
    [MixpanelEventParams.SEATS]: seats,
    [MixpanelEventParams.BILLING_PERIOD]: billingCycle === 'year' ? BillingPeriod.YEARLY : BillingPeriod.MONTHLY,
    [MixpanelEventParams.CTA]: PlanCtaKind.TRY_FOR_FREE,
    [MixpanelEventParams.LOCATION]: PlanLocation.SAFE_PLANS_PAGE,
  })

const SafeProPlans = () => {
  const isDarkMode = useDarkMode()
  const Lockup = isDarkMode ? SafeProLockupDark : SafeProLockup
  const [entry] = useState(takePlansEntry)
  useTrackOnce(SAFE_PRO_EVENTS.PLANS_PAGE_VIEWED, {
    ...entry,
    [MixpanelEventParams.LOCATION]: PlanLocation.SAFE_PLANS_PAGE,
  })

  return (
    <SafeProPlansView
      logo={<Lockup className="-my-1 h-8 w-auto self-start" aria-label="Safe Pro" />}
      plans={SAFE_PRO_TRIAL_PLANS}
      enterprise={{
        subtitle: ENTERPRISE_TIER.copy?.subtitle ?? '',
        seatsLabel: 'More than 20 Safe accounts',
        contactSalesUrl: CONTACT_SALES_URL,
      }}
      sections={SECTIONS}
      currency={SAFE_PRO_CURRENCY}
      trialDays={SAFE_PRO_TRIAL_DAYS}
      signInUrl={SIGN_IN_URL}
      onTryForFree={trackTryForFree}
    />
  )
}

export default SafeProPlans
