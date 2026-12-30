import type { Meta, StoryObj } from '@storybook/react'
import { HelpCenterArticle } from '@safe-global/utils/config/constants'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import SettingsCard from '@safe-global/views/components/settings/SettingsCard'
import RecoverySettingsDescription from './RecoverySettingsDescription'

const meta = {
  title: 'Features/Recovery/RecoverySettingsDescription',
  component: RecoverySettingsDescription,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <SettingsCard title="Account recovery" titleClassName="mb-2">
        <Story />
      </SettingsCard>
    ),
  ],
  tags: ['autodocs'],
  args: {
    onRetry: () => {},
    status: 'on',
    learnMoreLink: <ExternalLink href={HelpCenterArticle.RECOVERY}>Learn more</ExternalLink>,
  },
} satisfies Meta<typeof RecoverySettingsDescription>

export default meta
type Story = StoryObj<typeof meta>

export const On: Story = {}

export const Off: Story = { args: { status: 'off' } }

export const BlockedByAllowlist: Story = { args: { status: 'blockedByAllowlist' } }

export const Loading: Story = { args: { status: 'loading' } }

export const LoadError: Story = { args: { status: 'error' } }
