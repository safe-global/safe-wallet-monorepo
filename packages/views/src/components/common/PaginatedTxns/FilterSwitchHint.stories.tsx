import type { Meta, StoryObj } from '@storybook/react'
import FilterSwitchHint from './FilterSwitchHint'

const meta: Meta<typeof FilterSwitchHint> = {
  title: 'Components/Common/PaginatedTxns/FilterSwitchHint',
  component: FilterSwitchHint,
  parameters: { layout: 'centered' },
  args: { onAction: () => {} },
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

export const ShowPayments: Story = { args: { title: "Can't find a payment?", actionLabel: 'Show payments' } }

export const SearchAddressCalled: Story = {
  args: { title: "Can't find a transaction?", actionLabel: 'Search address called' },
}
