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
  title: 'Pages/Private notes/Transaction page',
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
export const PrivateNote: Story = txDetailStory(
  QUEUED_ID,
  withPrivateNotes(() => ({ notes: { [QUEUED_ID]: STORY_NOTES.invoice() } })),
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

const publicNoteStory = (): Story => {
  const story = txDetailStory(QUEUED_ID)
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

/** A note written before private notes: still readable, labelled public */
export const PublicNote: Story = publicNoteStory()
