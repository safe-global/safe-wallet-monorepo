import type { Meta, StoryObj } from '@storybook/react'
import ConfigurationUnavailableAlert from './ConfigurationUnavailableAlert'

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistFlow/ConfigurationUnavailableAlert',
  component: ConfigurationUnavailableAlert,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-xl rounded-xl bg-card p-6">
        <Story />
      </div>
    ),
  ],
  tags: ['autodocs'],
} satisfies Meta<typeof ConfigurationUnavailableAlert>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
