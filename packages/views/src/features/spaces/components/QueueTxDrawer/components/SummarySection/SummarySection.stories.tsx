import type { Meta, StoryObj } from '@storybook/react'
import SummarySection from './SummarySection'
import { baseModel, conflictsModel, EXPANDED_SECTIONS, renderStoryParty, SECURITY_ISSUES } from '../../storyData'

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
    conflicts: baseModel.conflicts,
    nonce: baseModel.nonce,
    issues: [],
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

/** What it waits on and competes with, under its nonce */
export const WithConflicts: Story = { args: { conflicts: conflictsModel.conflicts } }

/** Security findings tag the rows they are about */
export const WithTags: Story = { args: { issues: [SECURITY_ISSUES.lookalike, SECURITY_ISSUES.unverifiedToken] } }
