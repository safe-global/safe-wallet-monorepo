import type { Meta, StoryObj } from '@storybook/react'
import ConflictsSection from './ConflictsSection'
import { conflictsModel, EXPANDED_SECTIONS } from '../../storyData'

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer/ConflictsSection',
  component: ConflictsSection,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-[560px]">
        <Story />
      </div>
    ),
  ],
  args: { conflicts: conflictsModel.conflicts, nonce: 42, sections: EXPANDED_SECTIONS },
} satisfies Meta<typeof ConflictsSection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const FlagsOnly: Story = {
  args: { conflicts: { sameNonce: [], flags: conflictsModel.conflicts.flags } },
}
