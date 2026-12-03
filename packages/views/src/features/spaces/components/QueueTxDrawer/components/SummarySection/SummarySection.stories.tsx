import type { Meta, StoryObj } from '@storybook/react'
import SummarySection from './SummarySection'
import { baseModel, EXPANDED_SECTIONS, renderStoryParty, storySlots } from '../../storyData'

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer/SummarySection',
  component: SummarySection,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-[560px]">
        <Story />
      </div>
    ),
  ],
  args: {
    summary: baseModel.summary,
    typeTag: storySlots.typeTag,
    action: storySlots.action,
    sections: EXPANDED_SECTIONS,
    renderParty: renderStoryParty,
  },
} satisfies Meta<typeof SummarySection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithApp: Story = {
  args: { summary: { ...baseModel.summary, app: { name: 'CoW Swap' }, status: undefined } },
}
