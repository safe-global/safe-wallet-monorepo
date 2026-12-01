import type { Meta, StoryObj } from '@storybook/react'
import { linkTo } from '@storybook/addon-links'
import { ArrowLeft } from 'lucide-react'
import { buildPlanTiers } from '../Sidebar/prototype/devPlans/planTiers'
import { PAID_PLANS } from '../Plans/plans.storyData'

type CheckoutPlan = 'Starter' | 'Business'

const TRIAL_DAYS = 14
const TRIAL_ACTIVE_TITLE = 'Prototypes/Trial active on the Workspaces page'
const tiers = buildPlanTiers(PAID_PLANS)

const smallestMonthlyOption = (plan: CheckoutPlan) => {
  const tier = tiers.find((candidate) => candidate.name === plan && candidate.billingCycle === 'month')
  const option = tier?.options.find((candidate) => typeof candidate.price === 'number')
  return { seats: option?.seats, currency: tier?.currency ?? 'eur' }
}

const formatMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat('en', { style: 'currency', currency, minimumFractionDigits: 2 }).format(amount)

const Row = ({ label, value, isStrong }: { label: string; value: string; isStrong?: boolean }) => (
  <div className={`flex justify-between text-sm ${isStrong ? 'font-semibold text-neutral-900' : 'text-neutral-600'}`}>
    <span>{label}</span>
    <span>{value}</span>
  </div>
)

/** Prototype: a stand-in for the Stripe-hosted trial checkout, which lives outside the app. */
const TrialCheckoutMock = ({ plan }: { plan: CheckoutPlan }) => {
  const { seats, currency } = smallestMonthlyOption(plan)

  return (
    <div className="flex min-h-screen flex-col bg-white font-sans text-neutral-900 md:flex-row">
      <div className="flex flex-1 justify-end bg-neutral-50 px-6 py-12 md:px-16">
        <div className="flex w-full max-w-md flex-col gap-8">
          <button
            type="button"
            className="flex items-center gap-2 self-start text-sm font-medium text-neutral-600 hover:text-neutral-900"
            onClick={() =>
              linkTo('Prototypes/Safe Pro tab in the sidebar', 'Full flow, from banner to Workspace setup')()
            }
          >
            <ArrowLeft className="size-4" />
            Safe
          </button>

          <div className="flex flex-col gap-2">
            <span className="text-base text-neutral-600">Try Safe Pro {plan}</span>
            <span className="text-4xl font-semibold tracking-tight">{TRIAL_DAYS} days free</span>
            <span className="text-sm text-neutral-600">
              To keep Safe Pro after {TRIAL_DAYS} days, add a payment method before your trial ends.
            </span>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex justify-between gap-4 text-sm">
              <div className="flex flex-col">
                <span className="font-medium">Safe Pro {plan}</span>
                {seats && <span className="text-neutral-500">{seats} Safe accounts</span>}
              </div>
              <span className="text-neutral-500">{TRIAL_DAYS} days free</span>
            </div>
            <hr className="border-neutral-200" />
            <Row label="Total due today" value={formatMoney(0, currency)} isStrong />
          </div>
        </div>
      </div>

      <div className="flex flex-1 px-6 py-12 md:px-16">
        <div className="flex w-full max-w-md flex-col gap-6">
          <div className="flex flex-col gap-2">
            <span className="text-base font-medium">Contact information</span>
            <label className="flex flex-col gap-1 text-sm text-neutral-600">
              Email
              <input
                type="email"
                defaultValue="alex@acme.com"
                className="rounded-md border border-neutral-300 px-3 py-2 text-neutral-900 shadow-sm"
              />
            </label>
          </div>

          <p className="text-sm text-neutral-600">No payment method needed to start the trial.</p>

          <button
            type="button"
            className="rounded-md bg-neutral-900 px-4 py-3 text-base font-semibold text-white hover:bg-neutral-800"
            onClick={() => linkTo(TRIAL_ACTIVE_TITLE, plan)()}
          >
            Start trial
          </button>

          <p className="text-center text-xs text-neutral-500">Powered by Stripe · Terms · Privacy</p>
        </div>
      </div>
    </div>
  )
}

const meta = {
  title: 'Prototypes/Stripe trial checkout (mock)',
  component: TrialCheckoutMock,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof TrialCheckoutMock>

export default meta
type Story = StoryObj<typeof meta>

export const Starter: Story = { args: { plan: 'Starter' } }
export const Business: Story = { args: { plan: 'Business' } }
