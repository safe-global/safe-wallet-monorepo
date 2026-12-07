import type { ReactNode } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { ArrowUpRight, Lock } from 'lucide-react'
import { highlightSafePro } from '@safe-global/views/components/common/ProHighlight'
import { Alert, AlertDescription, AlertTitle } from '@safe-global/views/components/ui/alert'
import { Button } from '@safe-global/views/components/ui/button'
import { Card } from '@safe-global/views/components/ui/card'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'
import { withMockProvider } from '@/storybook/decorators'
import ProWordmark from '@/public/images/safe-pro/pro-wordmark.svg'
import { SAFE_PRO_HEADLINE } from '../utils/safeProHeadline'
import bannerCss from './SafeProWorkspacesBanner/styles.module.css'

// Prototype: the upgrade prompts outside the transaction flow. Every button opens the Workspaces sign-in in a new tab.
const SIGN_IN_URL = '/?path=/story/pages-onboarding-spaceslist--signed-out'

/** Dedicated space button: dark, green arrow, opens in a new tab. */
const TryForFree = ({ className, size }: { className?: string; size?: 'action' }) => (
  <Button
    size={size}
    className={cn('shrink-0', className)}
    render={<a href={SIGN_IN_URL} target="_blank" rel="noopener noreferrer" />}
  >
    Try for free
    <ArrowUpRight data-icon="inline-end" className="text-green-400" />
  </Button>
)

const Frame = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-col gap-2">
    <Typography variant="paragraph-small" color="muted">
      {label}
    </Typography>
    {children}
  </div>
)

const SettingsLock = () => (
  <Frame label="Settings, proposers (spending limits uses the same notice)">
    <Alert variant="subtle">
      <Lock />
      <AlertTitle>
        <Typography variant="paragraph-bold">{highlightSafePro('Adding proposers requires Safe Pro')}</Typography>
      </AlertTitle>
      <AlertDescription>
        <Typography>Existing ones stay active.</Typography>
        <TryForFree size="action" />
      </AlertDescription>
    </Alert>
  </Frame>
)

const MyAccountsBanner = () => (
  <Frame label="Safe Pro banner on My accounts">
    <Card size="none" radius="xl" className={cn('w-full', bannerCss.banner)}>
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <span className={cn('flex shrink-0 items-center rounded-md', bannerCss.proChip)}>
          <ProWordmark className="h-3 w-8 overflow-visible" />
        </span>
        <div className="flex w-full min-w-0 flex-1 flex-col items-start gap-3 sm:w-auto sm:flex-row sm:items-center sm:gap-4">
          <div className="flex min-w-0 flex-1 flex-col items-start">
            <Typography variant="paragraph-large-bold">{SAFE_PRO_HEADLINE}</Typography>
            <Typography variant="paragraph-small" color="muted">
              Your Safe accounts remain free in My accounts.
            </Typography>
          </div>
          <TryForFree className={bannerCss.learnMore} />
        </div>
      </div>
    </Card>
  </Frame>
)

const AllPrompts = () => (
  <div className="flex max-w-[760px] flex-col gap-8">
    <SettingsLock />
    <MyAccountsBanner />
  </div>
)

const meta = {
  title: 'Prototypes/Upgrade prompts, after',
  component: AllPrompts,
  parameters: { layout: 'padded' },
  decorators: [withMockProvider()],
  tags: ['skip-visual-test'],
} satisfies Meta<typeof AllPrompts>

export default meta
type Story = StoryObj<typeof meta>

export const All: Story = {}
export const SettingsProposers: Story = { render: () => <SettingsLock /> }
export const MyAccounts: Story = { render: () => <MyAccountsBanner /> }
