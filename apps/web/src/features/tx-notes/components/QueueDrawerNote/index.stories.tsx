import type { Meta, StoryObj } from '@storybook/react'
import { withMockProvider } from '@/storybook/decorators'
import { hiddenStoryNote, storyNote } from '../../public/services/workspaceNotes.storyData'
import QueueDrawerNote from './index'

// The Transaction note in the Workspace queue drawer, from the note on the queue item
const meta = {
  title: 'Features/TxNotes/QueueDrawerNote',
  component: QueueDrawerNote,
  parameters: { layout: 'padded' },
  decorators: [withMockProvider({ shadcn: true, withPaper: true })],
  args: { spaceId: '1', note: storyNote('invoice') },
} satisfies Meta<typeof QueueDrawerNote>

export default meta
type Story = StoryObj<typeof meta>

export const Workspace: Story = {}

/** The author's own note in its first 10 minutes */
export const JustWritten: Story = { args: { note: storyNote('mine') } }

export const Hidden: Story = { args: { note: hiddenStoryNote() } }
