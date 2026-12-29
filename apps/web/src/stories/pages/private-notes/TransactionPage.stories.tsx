import type { Meta, StoryObj } from '@storybook/react'
import { http, HttpResponse, type RequestHandler } from 'msw'
import type { WorkspaceNoteDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { createMockTransactionDetails, getFixtureData } from '@/stories/mocks/handlers'
import {
  hiddenStoryNote,
  storyNote,
  workspaceNotesHandler,
} from '@/features/tx-notes/public/services/workspaceNotes.storyData'
import TxDetail from '@/pages/transactions/tx'

// Step 2 of 3: a signer reads the note CGW returns for the transaction, above the transaction data.
const meta = {
  title: 'Pages/Workspace notes/Transaction page',
  component: TxDetail,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof TxDetail>

export default meta
type Story = StoryObj<typeof meta>

const SPACE_ID = '1'
// The mocked details depend on the id: "abc1" is an awaiting transfer, "exec1" the same transfer executed
const QUEUED_ID = 'multisig_0x1234_0xabc1'
const EXECUTED_ID = 'multisig_0x1234_0xexec1'

const { safeData } = getFixtureData('efSafe')

// Without the Safe in the Workspace, the Safe page drops the `spaceId` of its URL
const spaceSafesHandler = http.get(/\/v1\/spaces\/[^/]+\/safes$/, () =>
  HttpResponse.json({ safes: { [safeData.chainId]: [safeData.address.value] } }),
)

const txDetailStory = (id: string, note?: () => WorkspaceNoteDto, handlers: RequestHandler[] = []): Story => {
  const setup = createMockStory({
    scenario: 'efSafe',
    wallet: 'owner',
    layout: 'fullPage',
    authenticated: true,
    features: { workspaceNotes: true },
    pathname: '/transactions/tx',
    query: { id, spaceId: SPACE_ID },
  })
  return {
    parameters: {
      ...setup.parameters,
      msw: { handlers: [...handlers, workspaceNotesHandler(note), spaceSafesHandler, ...setup.handlers] },
    },
    decorators: [setup.decorator],
  }
}

/** A member of the Workspace reads the proposer's note before signing */
export const WorkspaceNote: Story = txDetailStory(QUEUED_ID, () => storyNote('invoice'))

/** The proposer's own note, 3 minutes old: Delete is offered until it is 10 minutes old */
export const JustWritten: Story = txDetailStory(QUEUED_ID, () => storyNote('mine'))

/** The limit, 280 characters */
export const LongNote: Story = txDetailStory(QUEUED_ID, () => storyNote('long'))

/** The note stays on the transaction after it executes */
export const Executed: Story = txDetailStory(EXECUTED_ID, () => storyNote('invoice'))

/** After a downgrade or the end of a trial: the note is kept, members cannot read it */
export const Hidden: Story = txDetailStory(QUEUED_ID, () => hiddenStoryNote())

/** A signer outside the Workspace: no note, and nothing that says one exists */
export const NonMember: Story = txDetailStory(QUEUED_ID)

const publicNoteHandler = http.get(/\/v1\/chains\/\d+\/transactions\//, () =>
  HttpResponse.json({
    ...createMockTransactionDetails(safeData, QUEUED_ID),
    note: 'Monthly contributor payroll, batch 2 of 3',
  }),
)

/** A note stored with the transaction, from before Workspace notes or added through the API: labelled public */
export const PublicNote: Story = txDetailStory(QUEUED_ID, undefined, [publicNoteHandler])

/** Rare: a Workspace note and a public note on one transaction. The Workspace note comes first. */
export const BothNotes: Story = txDetailStory(QUEUED_ID, () => storyNote('invoice'), [publicNoteHandler])
