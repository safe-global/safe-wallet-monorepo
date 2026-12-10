import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import OpenApprovalsWarning from './OpenApprovalsWarning'

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistFlow/OpenApprovalsWarning',
  component: OpenApprovalsWarning,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-2xl rounded-xl bg-card p-6">
        <Story />
      </div>
    ),
  ],
  tags: ['autodocs'],
  args: { onRevoke: fn() },
} satisfies Meta<typeof OpenApprovalsWarning>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
