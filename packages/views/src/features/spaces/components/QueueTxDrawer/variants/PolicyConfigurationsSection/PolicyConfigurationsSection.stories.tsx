import type { Meta, StoryObj } from '@storybook/react'
import PolicyConfigurationsSection from './PolicyConfigurationsSection'
import { DEFAULT_SECTIONS } from '../../storyData'

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer/PolicyConfigurationsSection',
  component: PolicyConfigurationsSection,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-[560px]">
        <Story />
      </div>
    ),
  ],
  args: {
    sections: DEFAULT_SECTIONS,
    children: <p className="text-sm">Rule 1 of 1 · USDC to Treasury</p>,
  },
} satisfies Meta<typeof PolicyConfigurationsSection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
