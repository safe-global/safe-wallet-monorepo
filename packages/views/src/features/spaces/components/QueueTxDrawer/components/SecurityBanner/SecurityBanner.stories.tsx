import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { SECURITY_ISSUES } from '../../storyData'
import SecurityBanner from './SecurityBanner'

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer/SecurityBanner',
  component: SecurityBanner,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-[480px]">
        <Story />
      </div>
    ),
  ],
  args: { issues: [SECURITY_ISSUES.untrusted], onReview: fn() },
} satisfies Meta<typeof SecurityBanner>

export default meta
type Story = StoryObj<typeof meta>

export const Critical: Story = {}

export const Warning: Story = { args: { issues: [SECURITY_ISSUES.delegate] } }

export const MoreFindings: Story = {
  args: { issues: [SECURITY_ISSUES.lookalike, SECURITY_ISSUES.untrusted, SECURITY_ISSUES.delegate] },
}
