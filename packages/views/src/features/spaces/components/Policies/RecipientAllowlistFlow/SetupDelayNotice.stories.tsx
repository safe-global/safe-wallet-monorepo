import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import SetupDelayNotice from './SetupDelayNotice'

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistFlow/SetupDelayNotice',
  component: SetupDelayNotice,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-xl rounded-xl bg-card p-6">
        <Story />
      </div>
    ),
  ],
  tags: ['autodocs'],
  args: { delaySeconds: 24 * 60 * 60, onRetry: fn() },
} satisfies Meta<typeof SetupDelayNotice>

export default meta
type Story = StoryObj<typeof meta>

export const OneDay: Story = {}

export const OneMinute: Story = { args: { delaySeconds: 60 } }

export const NoDelay: Story = { args: { delaySeconds: 0 } }

export const LoadFailed: Story = { args: { delaySeconds: undefined } }
