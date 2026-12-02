import type { Meta, StoryObj } from '@storybook/react'
import { withMockProvider } from '@/storybook/decorators'
import { AppRoutes } from '@/config/routes'
import { WORKSPACE_NOTE_DELETE_WINDOW_MS } from '../../constants'
import { storyNote, toNoteProps } from '../../public/services/workspaceNotesStoryData'
import PrivateNote from './index'

// The block a signer reads a note in, in the Safe: transaction details and the confirm screen.
const meta = {
  title: 'Features/TxNotes/PrivateNote',
  component: PrivateNote,
  parameters: { layout: 'padded' },
  decorators: [withMockProvider({ shadcn: true, withPaper: true })],
} satisfies Meta<typeof PrivateNote>

export default meta
type Story = StoryObj<typeof meta>

const note = (key: Parameters<typeof storyNote>[0]) => toNoteProps(storyNote(key))

export const Private: Story = { args: { variant: 'private', ...note('invoice') } }

const deletable = () => {
  const props = note('mine')
  return { ...props, deleteUntil: (props.createdAt ?? 0) + WORKSPACE_NOTE_DELETE_WINDOW_MS, onDelete: () => {} }
}

/** The author's own note in its first 10 minutes: it can be deleted, never edited */
export const JustWritten: Story = { args: { variant: 'private', ...deletable() } }

/** The limit, 280 characters, in full */
export const PrivateLong: Story = { args: { variant: 'private', ...note('long') } }

/** A note that pushes the signer. The link is plain text and the label says who wrote it. */
export const Pressure: Story = { args: { variant: 'private', ...note('pressure') } }

/** After a downgrade or the end of a trial: the note is kept, members cannot read it */
export const Hidden: Story = { args: { variant: 'hidden', upgradeHref: AppRoutes.spaces.plans } }

/** A note stored with the transaction, from before Workspace notes or added through the API: labelled public */
export const Public: Story = {
  args: { variant: 'public', text: 'Monthly contributor payroll, batch 2 of 3', author: 'transaction creator' },
}

export const AllVariants: Story = {
  args: { variant: 'private' },
  render: () => (
    <div className="flex max-w-2xl flex-col gap-4">
      <PrivateNote variant="private" {...note('invoice')} />
      <PrivateNote variant="private" {...deletable()} />
      <PrivateNote variant="private" {...note('long')} />
      <PrivateNote variant="private" {...note('pressure')} />
      <PrivateNote variant="hidden" upgradeHref={AppRoutes.spaces.plans} />
      <PrivateNote variant="public" text="Monthly contributor payroll, batch 2 of 3" author="transaction creator" />
    </div>
  ),
}
