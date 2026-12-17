import type { Meta, StoryObj } from '@storybook/react'
import NoteSection from './NoteSection'
import { conflictsModel, EXPANDED_SECTIONS, storyTransactionNoteContent } from '../../storyData'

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

/** Only the public note */
export const PublicNote: Story = {}

export const PublicNoteWithoutAuthor: Story = { args: { note: { text: 'Pay the auditors.' } } }

/** The Transaction note first, then the public note */
export const BothNotes: Story = { args: { transactionNote: storyTransactionNoteContent('workspace') } }

/** The author's own note, within its 10 minute delete window */
export const DeletableNote: Story = {
  args: { note: undefined, transactionNote: storyTransactionNoteContent('deletable') },
}

/** On a plan without notes */
export const HiddenNote: Story = { args: { transactionNote: storyTransactionNoteContent('hidden') } }
