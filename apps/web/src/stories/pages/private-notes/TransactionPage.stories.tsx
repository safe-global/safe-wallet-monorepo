import type { Meta, StoryObj } from '@storybook/react'
import { http, HttpResponse } from 'msw'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { createMockTransactionDetails, getFixtureData } from '@/stories/mocks/handlers'
import {
  HIDDEN_STORY_NOTE,
  STORY_NOTES,
  withPrivateNotes,
} from '@/features/tx-notes/public/services/privateNotesStoryData'
import TxDetail from '@/pages/transactions/tx'

// Prototype: step 2 of 3, a signer reads the note on the transaction's page, above the transaction data.
const meta = {
  title: 'Pages/Workspace notes/Transaction page',
  component: TxDetail,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof TxDetail>

export default meta
type Story = StoryObj<typeof meta>

// The mocked details depend on the id: "abc1" is an awaiting transfer, "exec1" the same transfer executed
const QUEUED_ID = 'multisig_0x1234_0xabc1'
const EXECUTED_ID = 'multisig_0x1234_0xexec1'

const txDetailStory = (id: string, notes?: ReturnType<typeof withPrivateNotes>): Story => {
  const setup = createMockStory({
    scenario: 'efSafe',
    wallet: 'owner',
    layout: 'fullPage',
    pathname: '/transactions/tx',
    query: { id },
  })
  return { parameters: { ...setup.parameters }, decorators: notes ? [notes, setup.decorator] : [setup.decorator] }
}

/** A member of the Workspace reads the proposer's note before signing */
export const WorkspaceNote: Story = txDetailStory(
  QUEUED_ID,
  withPrivateNotes(() => ({ notes: { [QUEUED_ID]: STORY_NOTES.invoice() } })),
)

/** The proposer's own note, 3 minutes old: Delete is offered until it is 10 minutes old */
export const JustWritten: Story = txDetailStory(
  QUEUED_ID,
  withPrivateNotes(() => ({ notes: { [QUEUED_ID]: STORY_NOTES.mine() } })),
)

/** The limit, 280 characters */
export const LongNote: Story = txDetailStory(
  QUEUED_ID,
  withPrivateNotes(() => ({ notes: { [QUEUED_ID]: STORY_NOTES.long() } })),
)

/** The note stays on the transaction after it executes */
export const Executed: Story = txDetailStory(
  EXECUTED_ID,
  withPrivateNotes(() => ({ notes: { [EXECUTED_ID]: STORY_NOTES.invoice() } })),
)

/** After a downgrade or the end of a trial: the note is kept, members cannot read it */
export const Hidden: Story = txDetailStory(QUEUED_ID, withPrivateNotes({ notes: { [QUEUED_ID]: HIDDEN_STORY_NOTE } }))

/** A signer outside the Workspace: no note, and nothing that says one exists */
export const NonMember: Story = txDetailStory(QUEUED_ID)

const publicNoteStory = (notes?: ReturnType<typeof withPrivateNotes>): Story => {
  const story = txDetailStory(QUEUED_ID, notes)
  const { safeData } = getFixtureData('efSafe')
  const handler = http.get(/\/v1\/chains\/\d+\/transactions\//, () =>
    HttpResponse.json({
      ...createMockTransactionDetails(safeData, QUEUED_ID),
      note: 'Monthly contributor payroll, batch 2 of 3',
    }),
  )
  const handlers = story.parameters?.msw?.handlers ?? []
  return { ...story, parameters: { ...story.parameters, msw: { handlers: [handler, ...handlers] } } }
}

/** A note stored with the transaction, from before Workspace notes or added through the API: labelled public */
export const PublicNote: Story = publicNoteStory()

/** Rare: a Workspace note and a public note on one transaction. The Workspace note comes first. */
export const BothNotes: Story = publicNoteStory(
  withPrivateNotes(() => ({ notes: { [QUEUED_ID]: STORY_NOTES.invoice() } })),
)
