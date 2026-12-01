import type { Meta, StoryObj } from '@storybook/react'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { getFixtureData, newRecipientAnalysisHandler } from '@/stories/mocks/handlers'
import TokenTransferFlow from '@/components/tx-flow/flows/TokenTransfer'
import { withPrivateNotes } from '@/features/tx-notes/public/services/privateNotesStoryData'

const setup = createMockStory({ scenario: 'efSafe', wallet: 'owner', shadcn: true })

const RECIPIENT = getFixtureData('efSafe').safeData.owners[0].value

// Prototype: step 1 of 3, the proposer writes the note. `initialStep` opens the send flow on Review.
const meta = {
  title: 'Pages/Workspace notes/Review step',
  component: TokenTransferFlow,
  args: {
    recipients: [{ recipient: RECIPIENT, tokenAddress: ZERO_ADDRESS, amount: '1' }],
    initialStep: 1,
  },
  decorators: [setup.decorator],
  parameters: {
    layout: 'fullscreen',
    ...setup.parameters,
    msw: { handlers: [newRecipientAnalysisHandler, ...setup.handlers] },
  },
} satisfies Meta<typeof TokenTransferFlow>

export default meta
type Story = StoryObj<typeof meta>

/** Signed in to a Workspace on Pro: the proposer can leave a private note */
export const Ready: Story = {}

/** Two signers of the Safe are not members of the Workspace */
export const OutsideSigners: Story = { decorators: [withPrivateNotes({ outsideSigners: 2 })] }

/** Wallet connected, not signed in to the Workspace */
export const SignedOut: Story = { decorators: [withPrivateNotes({ access: 'signedOut' })] }

/** The Workspace's plan has no private notes */
export const LockedPlan: Story = { decorators: [withPrivateNotes({ access: 'lockedPlan' })] }

/** The Safe is in no Workspace */
export const NoWorkspace: Story = { decorators: [withPrivateNotes({ access: 'noWorkspace' })] }
