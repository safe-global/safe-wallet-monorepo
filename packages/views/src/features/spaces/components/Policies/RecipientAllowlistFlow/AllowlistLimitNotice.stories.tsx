import type { Meta, StoryObj } from '@storybook/react'
import AllowlistLimitNotice from './AllowlistLimitNotice'
import { TOO_MANY_CONFIGURATIONS_ERROR } from './constants'

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistFlow/AllowlistLimitNotice',
  component: AllowlistLimitNotice,
  parameters: { layout: 'padded' },
  args: { canAddToken: false, canAddRecipients: false },
  decorators: [
    (Story) => (
      <div className="max-w-xl rounded-xl bg-card p-6">
        <Story />
      </div>
    ),
  ],
  tags: ['autodocs'],
} satisfies Meta<typeof AllowlistLimitNotice>

export default meta
type Story = StoryObj<typeof meta>

export const NothingFits: Story = {}

export const NoMoreTokens: Story = { args: { canAddRecipients: true } }

export const NoMoreRecipients: Story = { args: { canAddToken: true } }

export const TooLarge: Story = { args: { sizeError: TOO_MANY_CONFIGURATIONS_ERROR } }
