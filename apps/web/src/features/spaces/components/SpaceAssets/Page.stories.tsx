import type { Meta, StoryObj } from '@storybook/react'
import { http, HttpResponse } from 'msw'
import type { SpaceAddressBookItemDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { createMockStory } from '@/stories/mocks/createMockStory'
import SpaceAssetsPage from './Page'

const SPACE_ID = '1'
const TREASURY = '0xa77dE01e157F9f57c7c4A326eEeaF0BDD2CFcd01'
const OPERATIONS = '0xB63F3D0a4A7eFd1D0C08A9Ef17C5E5D3dBbDe867'

const spaceSafesHandler = http.get(/\/v1\/spaces\/[^/]+\/safes$/, () =>
  HttpResponse.json({ safes: { '1': [TREASURY, OPERATIONS], '137': [TREASURY] } }),
)

const treasuryContact: SpaceAddressBookItemDto = {
  name: 'Treasury',
  address: TREASURY,
  chainIds: ['1', '137'],
  tagIds: [],
  createdBy: 'Unknown user',
  createdByUserId: 1,
  lastUpdatedBy: 'Unknown user',
  lastUpdatedByUserId: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const spaceAddressBookHandler = http.get(/\/v1\/spaces\/[^/]+\/address-book$/, () =>
  HttpResponse.json({ spaceUuid: SPACE_ID, data: [treasuryContact], tags: [] }),
)

const setup = createMockStory({
  scenario: 'efSafe',
  wallet: 'owner',
  authenticated: true,
  pathname: '/spaces/assets',
  query: { spaceId: SPACE_ID },
  layout: 'paper',
  shadcn: true,
})

const meta = {
  title: 'Features/Spaces/Assets/SpaceAssetsPage',
  component: SpaceAssetsPage,
  args: { spaceId: SPACE_ID },
  parameters: {
    ...setup.parameters,
    msw: { handlers: [spaceSafesHandler, spaceAddressBookHandler, ...setup.handlers] },
  },
  decorators: [setup.decorator],
} satisfies Meta<typeof SpaceAssetsPage>

export default meta
type Story = StoryObj<typeof meta>

/** Two Space Safes, one named "Treasury" in the Space and also on Polygon, each answered with the scenario's portfolio */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const { within } = await import('storybook/test')
    await within(canvasElement).findAllByTestId('space-assets-row', {}, { timeout: 10_000 })
  },
}

/** A Space without Safe accounts */
export const Empty: Story = {
  parameters: { msw: { handlers: setup.handlers } },
}
