import type { Meta, StoryObj } from '@storybook/react'
import { delay, http, HttpResponse } from 'msw'
import { createMockStory } from '@/stories/mocks/createMockStory'
import SpaceTransactionsPage from './Page'
import {
  QUEUE_SECTIONS,
  SPACE_QUEUE_URL,
  TX_DETAILS_HANDLER,
  toQueuePage,
  withQueueNotes,
} from './SpaceTransactionQueue.storyData'
import { hiddenStoryNote, storyNote } from '@/features/tx-notes/public/services/workspaceNotes.storyData'

const SPACE_ID = '1'

const setup = createMockStory({
  scenario: 'efSafe',
  wallet: 'owner',
  authenticated: true,
  features: { workspaceNotes: true },
  pathname: '/spaces/transactions',
  query: { spaceId: SPACE_ID },
  layout: 'paper',
  shadcn: true,
  handlers: [http.get(SPACE_QUEUE_URL, () => HttpResponse.json(toQueuePage(QUEUE_SECTIONS)))],
})

const meta = {
  title: 'Features/Spaces/Transactions/SpaceTransactionsPage',
  component: SpaceTransactionsPage,
  args: { spaceId: SPACE_ID },
  // Ahead of the defaults, which already answer every transaction details request
  parameters: { ...setup.parameters, msw: { handlers: [TX_DETAILS_HANDLER, ...setup.handlers] } },
  decorators: [setup.decorator],
} satisfies Meta<typeof SpaceTransactionsPage>

export default meta
type Story = StoryObj<typeof meta>

/** The Workspace queue: two Safes, a conflict at nonce 57 on Ethereum and a second chain under the first Safe. */
export const Default: Story = {}

const drawerSetup = createMockStory({
  scenario: 'efSafe',
  wallet: 'owner',
  authenticated: true,
  pathname: '/spaces/transactions',
  query: { spaceId: SPACE_ID, tx: 'a-1-57a' },
  layout: 'paper',
  shadcn: true,
  handlers: [http.get(SPACE_QUEUE_URL, () => HttpResponse.json(toQueuePage(QUEUE_SECTIONS)))],
})

/** The queue with the drawer open on one of the two conflicting transactions at nonce 57. */
export const WithDrawerOpen: Story = {
  parameters: { ...drawerSetup.parameters, msw: { handlers: [TX_DETAILS_HANDLER, ...drawerSetup.handlers] } },
  decorators: [drawerSetup.decorator],
}

/**
 * A search is loading: the last queue stays on screen, dimmed and inert, with an "Updating results…" status.
 * The searched queue never answers, so the screenshot holds this state.
 */
export const UpdatingResults: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(SPACE_QUEUE_URL, async ({ request }) => {
          if (new URL(request.url).searchParams.has('search')) {
            await delay('infinite')
          }
          return HttpResponse.json(toQueuePage(QUEUE_SECTIONS))
        }),
        ...setup.handlers,
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const { userEvent, within } = await import('storybook/test')
    const canvas = within(canvasElement)
    await canvas.findByTestId('space-queue-body', {}, { timeout: 5000 })
    await userEvent.type(canvas.getByRole('textbox', { name: 'Search transactions' }), 'treasury')
    await canvas.findByText('Updating results…', {}, { timeout: 3000 })
  },
}

// Notes by panel width: in Details under 1050px, a Note column from 1050px, the note's text from 1880px
const withNotesQueue = (notes: () => Parameters<typeof withQueueNotes>[1]): Story['parameters'] => ({
  msw: {
    handlers: [
      TX_DETAILS_HANDLER,
      http.get(SPACE_QUEUE_URL, () => HttpResponse.json(toQueuePage(withQueueNotes(QUEUE_SECTIONS, notes())))),
      ...setup.handlers,
    ],
  },
})

const QUEUE_NOTES = () => ({
  'a-1-56': storyNote('invoice'),
  'a-1-57a': storyNote('pressure'),
  'b-1-4': storyNote('long'),
})

/** Three of five transactions carry a note */
export const PrivateNotes: Story = { parameters: withNotesQueue(QUEUE_NOTES) }

/** The first note's tooltip, opened by hovering its icon */
export const PrivateNoteOpen: Story = {
  parameters: withNotesQueue(QUEUE_NOTES),
  play: async ({ canvasElement }) => {
    const { userEvent, within } = await import('storybook/test')
    const canvas = within(canvasElement)
    const [note] = await canvas.findAllByTestId('queue-note', {}, { timeout: 10000 })
    await userEvent.hover(note)
    await within(document.body).findByText('Transaction note · off-chain', {}, { timeout: 3000 })
  },
}

/** Shows the note's text from a 1880px panel: needs a window about 1950px wide, or it looks like PrivateNotes */
export const PrivateNotesExtraWide: Story = {
  parameters: { ...withNotesQueue(QUEUE_NOTES), viewport: { defaultViewport: 'responsive' } },
  tags: ['skip-visual-test'],
}

/** After a downgrade or the end of a trial: the notes are kept, members cannot read them */
export const PrivateNotesHidden: Story = {
  parameters: withNotesQueue(() => ({
    'a-1-56': hiddenStoryNote(),
    'a-1-57a': hiddenStoryNote(),
    'b-1-4': hiddenStoryNote(),
  })),
}
