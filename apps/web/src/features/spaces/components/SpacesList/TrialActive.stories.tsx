import type { Meta, StoryObj } from '@storybook/react'
import { mswLoader } from 'msw-storybook-addon'
import { linkTo } from '@storybook/addon-links'
import { ArrowRight, Check } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { Card } from '@safe-global/views/components/ui/card'
import { highlightSafePro } from '@safe-global/views/components/common/ProHighlight'
import { Typography } from '@safe-global/views/components/ui/typography'
import { useLoadFeature } from '@/features/__core__'
import { MyAccountsFeature } from '@/features/myAccounts'
import { useDarkMode } from '@/hooks/useDarkMode'
import { createMockStory } from '@/stories/mocks'
import css from './styles.module.css'

type TrialPlan = 'Starter' | 'Business' | 'Enterprise'

const TRIAL_DAYS = 14

// Prototype: the three Workspace points swapped for what each Pro plan gives.
const PRO_BENEFITS: Record<TrialPlan, string[]> = {
  Starter: [
    '10 sponsored transactions every month',
    'Recipient checks and transaction simulation',
    'Shared address book for your team',
  ],
  Business: [
    'Policies to control how funds move',
    '50 sponsored transactions every month',
    'Proposers, priority support and onboarding',
  ],
  Enterprise: [
    'Unlimited sponsored transactions',
    'Policies and advanced threat analysis',
    'Custom capacity and multiple Workspaces',
  ],
}

const trialEndDate = () =>
  new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

/** Copy of the Workspaces page's empty-state card, for people who just started a trial from the wallet. */
const TrialActiveCard = ({ plan }: { plan: TrialPlan }) => {
  const isDarkMode = useDarkMode()

  return (
    <Card
      size="none"
      // eslint-disable-next-line no-restricted-syntax -- Figma's 32px corner has no Card `radius` option
      className="w-full rounded-4xl p-1 text-center"
    >
      <div className="relative flex flex-col items-center gap-8 overflow-hidden rounded-t-[calc(2rem-4px)] bg-muted p-8 text-left before:absolute before:top-[72%] before:-left-16 before:size-96 before:-translate-y-1/2 before:rounded-full before:bg-[var(--color-static-text-brand)] before:opacity-45 before:blur-3xl md:flex-row md:items-end md:gap-16">
        <div className="relative flex shrink-0 flex-col gap-4 md:self-center">
          {PRO_BENEFITS[plan].map((benefit) => (
            <div key={benefit} className="flex flex-row items-center gap-2">
              <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-background-light-hover)]">
                <Check className="size-4 text-badge-dot-success" strokeWidth={1.5} />
              </div>
              <Typography variant="paragraph-large" className="font-medium whitespace-nowrap">
                {benefit}
              </Typography>
            </div>
          ))}
        </div>

        <img
          src={isDarkMode ? '/images/spaces/workspaces_empty_dark.webp' : '/images/spaces/workspaces_empty.png'}
          alt="Workspace dashboard showing accounts grouped by Workspace"
          className="relative -my-8 h-auto w-full min-w-0 md:-mr-8 md:w-[60%]"
        />
      </div>

      <div className="flex flex-col items-center gap-6 p-8">
        <div className="flex flex-col items-center gap-2">
          <Typography variant="h3">{highlightSafePro(`Your Safe Pro ${plan} trial is active`)}</Typography>
          <Typography color="muted">
            Free until {trialEndDate()}. Set up your Workspace to start using Safe Pro.
          </Typography>
        </div>

        <div className="h-12">
          <Button
            size="lg"
            accentIcon
            // eslint-disable-next-line no-restricted-syntax -- same bespoke CTA sizing as the Workspaces page button
            className="h-full rounded-lg px-6 py-3 text-base"
            onClick={() => linkTo('Features/Spaces/CreateSpaceOnboarding', 'Default')()}
          >
            Get started
            <ArrowRight className="size-5" />
          </Button>
        </div>
      </div>
    </Card>
  )
}

/** The Workspaces page frame: Safe Pro / My accounts tabs above the card. */
const TrialActivePage = ({ plan }: { plan: TrialPlan }) => {
  const { AccountsNavigation } = useLoadFeature(MyAccountsFeature)
  return (
    <div className={css.container}>
      <div className={css.mySpaces}>
        <div className={css.spacesHeader}>
          <AccountsNavigation />
        </div>
        <TrialActiveCard plan={plan} />
      </div>
    </div>
  )
}

const setup = createMockStory({
  scenario: 'efSafe',
  pathname: '/welcome/spaces',
  authenticated: true,
  wallet: 'connected',
  layout: 'fullPage',
  features: { safePro: true, oidcAuth: true },
})

const meta = {
  title: 'Prototypes/Trial active on the Workspaces page',
  component: TrialActivePage,
  loaders: [mswLoader],
  parameters: { ...setup.parameters, layout: 'fullscreen' },
  decorators: [setup.decorator],
} satisfies Meta<typeof TrialActivePage>

export default meta
type Story = StoryObj<typeof meta>

export const Starter: Story = { args: { plan: 'Starter' } }
export const Business: Story = { args: { plan: 'Business' } }
export const Enterprise: Story = { args: { plan: 'Enterprise' } }
