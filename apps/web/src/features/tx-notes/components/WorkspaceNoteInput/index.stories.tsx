import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { withMockProvider } from '@/storybook/decorators'
import { storyNote } from '../../public/services/workspaceNotes.storyData'
import type { WorkspaceNoteAccessState } from '../../types'
import WorkspaceNoteInput from './index'

const READY: WorkspaceNoteAccessState = {
  access: 'ready',
  spaceId: '1',
  workspaceName: 'Northwind Treasury',
  planName: 'Business',
  outsideSigners: 0,
}

// The note field on the Review step: for the Workspace only, 280 characters, written once by the proposer.
const meta = {
  title: 'Features/TxNotes/WorkspaceNoteInput',
  component: WorkspaceNoteInput,
  parameters: { layout: 'padded' },
  args: { onChange: fn(), accessState: READY },
  decorators: [
    (Story) => (
      <div className="max-w-[640px]">
        <Story />
      </div>
    ),
    withMockProvider({ shadcn: true, withPaper: true }),
  ],
} satisfies Meta<typeof WorkspaceNoteInput>

export default meta
type Story = StoryObj<typeof meta>

/** Signed in to a Workspace whose plan includes notes */
export const Default: Story = {}

export const Filled: Story = { args: { defaultValue: storyNote('invoice').text ?? '' } }

/** 280 of 280: typing stops and the counter changes colour */
export const AtLimit: Story = { args: { defaultValue: storyNote('long').text ?? '' } }

/** Two signers of the Safe are not members of the Workspace, so they never see the note */
export const OutsideSigners: Story = {
  args: { defaultValue: storyNote('invoice').text ?? '', accessState: { ...READY, outsideSigners: 2 } },
}

/** The Safe is open in a Workspace, the wallet is connected, the user is not signed in */
export const SignedOut: Story = { args: { accessState: { ...READY, access: 'signedOut' } } }

/** The Workspace's plan has no notes */
export const LockedPlan: Story = { args: { accessState: { ...READY, access: 'lockedPlan', planName: 'Free' } } }

/** The Safe is open outside any Workspace */
export const NoWorkspace: Story = { args: { accessState: { ...READY, access: 'noWorkspace', spaceId: null } } }
