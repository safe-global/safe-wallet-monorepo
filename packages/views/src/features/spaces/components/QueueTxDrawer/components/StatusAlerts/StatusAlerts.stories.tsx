import type { Meta, StoryObj } from '@storybook/react'
import StatusAlerts from './StatusAlerts'
import { conflictsModel } from '../../storyData'

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer/StatusAlerts',
  component: StatusAlerts,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-[560px]">
        <Story />
      </div>
    ),
  ],
  args: {
    alerts: [
      ...conflictsModel.alerts,
      {
        id: 'imitation',
        tone: 'error',
        title: 'Possible address poisoning',
        description: 'The recipient looks like an address you used before.',
      },
      { id: 'toSelf', tone: 'info', title: 'Sends to this Safe' },
    ],
  },
} satisfies Meta<typeof StatusAlerts>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
