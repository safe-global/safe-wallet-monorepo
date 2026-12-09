import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { withMockProvider } from '@/storybook/decorators'
import { AppRoutes } from '@/config/routes'
import { WORKSPACE_NOTE_DELETE_WINDOW_MS } from '../../constants'
import { storyNote, toNoteProps } from '../../public/services/workspaceNotes.storyData'
import NoteBlock from './index'

// The block a signer reads a note in, in the Safe: transaction details and the confirm screen.
const meta = {
  title: 'Features/TxNotes/NoteBlock',
  component: NoteBlock,
  parameters: { layout: 'padded' },
  decorators: [withMockProvider({ shadcn: true, withPaper: true })],
} satisfies Meta<typeof NoteBlock>

export default meta
type Story = StoryObj<typeof meta>

const note = (key: Parameters<typeof storyNote>[0]) => toNoteProps(storyNote(key))

export const Workspace: Story = { args: { variant: 'workspace', ...note('invoice') } }

const deletable = () => {
  const props = note('mine')
  return { ...props, deleteUntil: (props.createdAt ?? 0) + WORKSPACE_NOTE_DELETE_WINDOW_MS, onDelete: fn() }
}

/** The author's own note in its first 10 minutes: it can be deleted, never edited */
export const JustWritten: Story = { args: { variant: 'workspace', ...deletable() } }

/** The limit, 280 characters, in full */
export const WorkspaceLong: Story = { args: { variant: 'workspace', ...note('long') } }

/** A note that pushes the signer. The link is plain text and the label says who wrote it. */
export const Pressure: Story = { args: { variant: 'workspace', ...note('pressure') } }

/** After a downgrade or the end of a trial: the note is kept, members cannot read it */
export const Hidden: Story = { args: { variant: 'hidden', upgradeHref: AppRoutes.spaces.plans } }

/** A note stored with the transaction, from before Workspace notes or added through the API: labelled public */
export const Public: Story = {
  args: { variant: 'public', text: 'Monthly contributor payroll, batch 2 of 3', author: 'transaction creator' },
}

export const AllVariants: Story = {
  args: { variant: 'workspace' },
  render: () => (
    <div className="flex max-w-2xl flex-col gap-4">
      <NoteBlock variant="workspace" {...note('invoice')} />
      <NoteBlock variant="workspace" {...deletable()} />
      <NoteBlock variant="workspace" {...note('long')} />
      <NoteBlock variant="workspace" {...note('pressure')} />
      <NoteBlock variant="hidden" upgradeHref={AppRoutes.spaces.plans} />
      <NoteBlock variant="public" text="Monthly contributor payroll, batch 2 of 3" author="transaction creator" />
    </div>
  ),
}
