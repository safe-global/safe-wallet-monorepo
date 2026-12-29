import type { Meta, StoryObj } from '@storybook/react'
import RecipientMatch from './RecipientMatch'

const meta: Meta<typeof RecipientMatch> = {
  title: 'Components/Transactions/TxFilterForm/RecipientMatch',
  component: RecipientMatch,
  parameters: { layout: 'centered' },
  args: { onChange: () => {} },
  decorators: [
    (Story) => (
      <div className="min-w-[400px] rounded-lg bg-card p-8">
        <Story />
      </div>
    ),
  ],
}

export default meta
type Story = StoryObj<typeof meta>

export const WhoWasPaid: Story = { args: { isTransfers: true } }

export const AddressCalled: Story = { args: { isTransfers: false } }
