import type { Meta, StoryObj } from '@storybook/react'
import NoteSection from './NoteSection'
import { conflictsModel, EXPANDED_SECTIONS } from '../../storyData'

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer/NoteSection',
  component: NoteSection,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-[560px]">
        <Story />
      </div>
    ),
  ],
  args: { note: conflictsModel.note, sections: EXPANDED_SECTIONS },
} satisfies Meta<typeof NoteSection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithoutByline: Story = { args: { note: { text: 'Pay the auditors.' } } }
