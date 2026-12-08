import { screen, within } from '@testing-library/react'
import { renderOnFakeClock } from '@/tests/test-utils'
import { SafeProPlans, type TrialPlan } from '../SafeProPlans'
import type { CompareSection } from '@safe-global/views/features/spaces/components/Plans/planCatalog'

const SIGN_IN_URL = '/welcome/spaces?from=upsell'

const PLANS: TrialPlan[] = [
  { name: 'Starter', subtitle: 'Starter subtitle', options: [{ seats: 2, price: { month: 189, year: 1990 } }] },
  {
    name: 'Business',
    subtitle: 'Business subtitle',
    options: [
      { seats: 5, price: { month: 669, year: 7190 } },
      { seats: 10, price: { month: 999, year: 10790 } },
    ],
  },
]

const SECTIONS: CompareSection[] = [
  {
    title: 'Limits',
    rows: Array.from({ length: 6 }, (_, i) => ({
      feature: `Feature ${i + 1}`,
      values: { Starter: true, Business: true, Enterprise: true },
    })),
  },
]

const renderPlans = (onTryForFree = jest.fn()) =>
  renderOnFakeClock(
    <SafeProPlans
      logo={<span>Safe Pro</span>}
      plans={PLANS}
      enterprise={{
        subtitle: 'Enterprise subtitle',
        seatsLabel: 'More than 20 Safe accounts',
        contactSalesUrl: '/sales',
      }}
      sections={SECTIONS}
      currency="eur"
      trialDays={14}
      signInUrl={SIGN_IN_URL}
      onTryForFree={onTryForFree}
    />,
  )

const priceOf = (plan: string) =>
  within(screen.getByText(plan).closest('[role="columnheader"]') as HTMLElement).getByTestId('plan-price')

describe('SafeProPlans', () => {
  it('starts collapsed and shows every feature row after Expand table', async () => {
    const { user } = renderPlans()

    expect(screen.queryByText('Feature 6')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Expand table' }))

    expect(screen.getByText('Feature 6')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Expand table' })).not.toBeInTheDocument()
  })

  it('opens the Workspaces sign-in in a new tab from Try for free', () => {
    renderPlans()

    const [starterLink] = screen.getAllByRole('link', { name: /try for free/i })

    expect(starterLink).toHaveAttribute('href', SIGN_IN_URL)
    expect(starterLink).toHaveAttribute('target', '_blank')
    expect(starterLink).toHaveAttribute('rel', expect.stringContaining('noopener'))
  })

  it('shows yearly prices after switching the billing period to Yearly', async () => {
    const { user } = renderPlans()

    expect(priceOf('Starter')).toHaveTextContent('€189/month excl. VAT')

    await user.click(screen.getByRole('tab', { name: 'Yearly' }))

    expect(priceOf('Starter')).toHaveTextContent('€1,990/year excl. VAT')
  })

  it('reports the plan, period and Safe accounts picked when Try for free is clicked', async () => {
    const onTryForFree = jest.fn()
    const { user } = renderPlans(onTryForFree)

    await user.click(screen.getByRole('tab', { name: '10 Safes' }))
    await user.click(screen.getAllByRole('link', { name: /try for free/i })[1])

    expect(priceOf('Business')).toHaveTextContent('€999')
    expect(onTryForFree).toHaveBeenCalledWith({ plan: 'Business', billingCycle: 'month', seats: 10 })
  })
})
