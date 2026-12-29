import type { Meta, StoryObj } from '@storybook/react'
import { http, HttpResponse } from 'msw'
import type { WorkspaceNoteDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { hiddenStoryNote, storyNote } from '@/features/tx-notes/public/services/workspaceNotes.storyData'
import SpaceTransactionsPage from './Page'
import {
  QUEUE_SECTIONS,
  SPACE_QUEUE_URL,
  TX_DETAILS_HANDLER,
  toQueuePage,
  withQueueNotes,
} from './SpaceTransactionQueue.storyData'

const SPACE_ID = '1'

const queueStory = (notes: () => Record<string, WorkspaceNoteDto>) => {
  const setup = createMockStory({
    scenario: 'efSafe',
    wallet: 'owner',
    authenticated: true,
    features: { workspaceNotes: true },
    pathname: '/spaces/transactions',
    query: { spaceId: SPACE_ID },
    layout: 'fullPage',
    handlers: [
      http.get(SPACE_QUEUE_URL, () => HttpResponse.json(toQueuePage(withQueueNotes(QUEUE_SECTIONS, notes())))),
    ],
  })
  return {
    parameters: { ...setup.parameters, msw: { handlers: [TX_DETAILS_HANDLER, ...setup.handlers] } },
    decorators: [setup.decorator],
  }
}

// Step 3 of 3: the Workspace queue with the notes CGW returns on its items, in the app's full page with its sidebar.
const meta = {
  title: 'Pages/Workspace notes/Workspace queue',
  component: SpaceTransactionsPage,
  args: { spaceId: SPACE_ID },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof SpaceTransactionsPage>

export default meta
type Story = StoryObj<typeof meta>

const NOTED = ['a-1-56', 'a-1-57a', 'b-1-4']

/** Three of five transactions carry a note */
export const WithNotes: Story = queueStory(() => ({
  [NOTED[0]]: storyNote('invoice'),
  [NOTED[1]]: storyNote('pressure'),
  [NOTED[2]]: storyNote('long'),
}))

/** After a downgrade or the end of a trial: the notes are kept, members cannot read them */
export const Hidden: Story = queueStory(() => Object.fromEntries(NOTED.map((txId) => [txId, hiddenStoryNote()])))
