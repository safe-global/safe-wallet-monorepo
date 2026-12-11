import type { Meta, StoryObj } from '@storybook/react'
import ConfigurationMismatchAlert from './ConfigurationMismatchAlert'

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistFlow/ConfigurationMismatchAlert',
  component: ConfigurationMismatchAlert,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-xl rounded-xl bg-card p-6">
        <Story />
      </div>
    ),
  ],
  tags: ['autodocs'],
} satisfies Meta<typeof ConfigurationMismatchAlert>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Cancel: Story = { args: { of: 'cancel' } }
