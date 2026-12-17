import type { Meta, StoryObj } from '@storybook/react'
import { http, HttpResponse } from 'msw'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { getFixtureData, newRecipientAnalysisHandler } from '@/stories/mocks/handlers'
import TokenTransferFlow from '@/components/tx-flow/flows/TokenTransfer'
import { workspaceNotesEntitlementsHandler } from '@/features/tx-notes/public/services/workspaceNotes.storyData'

const { safeData } = getFixtureData('efSafe')
const RECIPIENT = safeData.owners[0].value
const SPACE_ID = '1'

const member = (id: number, address: string) => ({
  id,
  role: 'MEMBER',
  name: `Member ${id}`,
  alias: null,
  invitedBy: null,
  status: 'ACTIVE',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  user: { id, status: 'ACTIVE', email: null, address },
})

// Every owner of the Safe but the first `outside` is an active member, matched by the address they sign in with
const membersHandler = (outside: number) =>
  http.get(/\/v1\/spaces\/[^/]+\/members$/, () =>
    HttpResponse.json({
      members: safeData.owners.slice(outside).map((owner, index) => member(index + 1, owner.value)),
    }),
  )

type ReviewStepSetup = { inWorkspace?: boolean; signedIn?: boolean; isGranted?: boolean; outsideSigners?: number }

// Step 1 of 3: the proposer writes the note. `initialStep` opens the send flow on Review.
const reviewStepStory = ({
  inWorkspace = true,
  signedIn = true,
  isGranted = true,
  outsideSigners = 0,
}: ReviewStepSetup = {}): Story => {
  const setup = createMockStory({
    scenario: 'efSafe',
    wallet: 'owner',
    shadcn: true,
    authenticated: signedIn,
    features: { safePro: true, workspaceNotes: true },
    query: inWorkspace ? { spaceId: SPACE_ID } : {},
  })
  return {
    decorators: [setup.decorator],
    parameters: {
      ...setup.parameters,
      msw: {
        handlers: [
          newRecipientAnalysisHandler,
          workspaceNotesEntitlementsHandler(isGranted),
          membersHandler(outsideSigners),
          ...setup.handlers,
        ],
      },
    },
  }
}

const meta = {
  title: 'Pages/Workspace notes/Review step',
  component: TokenTransferFlow,
  args: {
    recipients: [{ recipient: RECIPIENT, tokenAddress: ZERO_ADDRESS, amount: '1' }],
    initialStep: 1,
  },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof TokenTransferFlow>

export default meta
type Story = StoryObj<typeof meta>

/** Signed in to a Workspace whose plan includes notes: the proposer can leave a note for the Workspace */
export const Ready: Story = reviewStepStory()

/** Two signers of the Safe are not members of the Workspace; the warning shows once a note is written */
export const OutsideSigners: Story = {
  ...reviewStepStory({ outsideSigners: 2 }),
  play: async ({ canvasElement }) => {
    const { userEvent, within } = await import('storybook/test')
    const canvas = within(canvasElement)
    await userEvent.type(await canvas.findByLabelText('Transaction note', {}, { timeout: 10000 }), 'INV-2041')
  },
}

/** Wallet connected, not signed in to the Workspace */
export const SignedOut: Story = reviewStepStory({ signedIn: false })

/** The Workspace's plan has no notes */
export const LockedPlan: Story = reviewStepStory({ isGranted: false })

/** The Safe is open outside any Workspace */
export const NoWorkspace: Story = reviewStepStory({ inWorkspace: false })
