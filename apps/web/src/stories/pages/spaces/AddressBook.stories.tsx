import type { Meta, StoryObj } from '@storybook/react'
import { mswLoader } from 'msw-storybook-addon'
import { http, HttpResponse } from 'msw'
import { within } from 'storybook/test'
import type { SpaceAddressBookDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { createChainData, createChainsPageData, createChainsPageDataV2 } from '@/stories/mocks/chains'
import { MOCK_SPACE_ID } from '@/stories/mocks/ids'
import SpaceAddressBook from '@/pages/spaces/address-book'

/**
 * Space Address Book page - shared address book for a Space.
 * Collaborative address management within a Space.
 */

const chain = createChainData()
chain.features = [...chain.features, FEATURES.PRIVATE_ADDRESS_BOOK, FEATURES.WORKSPACES_ADDRESS_BOOK_V2]

const chainHandlers = [
  http.get(/\/v1\/chains\/\d+$/, () => HttpResponse.json(chain)),
  http.get(/\/v1\/chains$/, () => HttpResponse.json(createChainsPageData(chain))),
  http.get(/\/v2\/chains$/, () => HttpResponse.json(createChainsPageDataV2(chain))),
]

const defaultSetup = createMockStory({
  scenario: 'efSafe',
  wallet: 'connected',
  layout: 'fullPage',
  pathname: '/spaces/address-book',
  authenticated: true,
  query: { spaceId: '1' },
})

const meta = {
  title: 'Pages/Spaces/AddressBook',
  component: SpaceAddressBook,
  loaders: [mswLoader],
  parameters: {
    layout: 'fullscreen',
    ...defaultSetup.parameters,
    msw: { handlers: [...chainHandlers, ...defaultSetup.handlers] },
  },
  decorators: [defaultSetup.decorator],
} satisfies Meta<typeof SpaceAddressBook>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

const contact = (name: string, address: string, chainIds: string[]) => ({
  name,
  address,
  chainIds,
  tagIds: [],
  createdBy: 'alice@example.com',
  createdByUserId: 1,
  lastUpdatedBy: 'alice@example.com',
  lastUpdatedByUserId: 1,
  createdAt: '2026-01-15T10:00:00.000Z',
  updatedAt: '2026-01-15T10:00:00.000Z',
})

const addressBook: SpaceAddressBookDto = {
  spaceUuid: MOCK_SPACE_ID,
  data: [
    contact('Treasury', '0xA77DE01e157f9f57C7c4A326eeEaf0BDD2CFcD01', ['1', '137']),
    contact('Payroll', '0xB63F3D0a4a7eFd1d0c08A9ef17C5e5d3DbBDE867', ['1']),
    contact('Exchange deposit', '0x5eD8Cee6b63b1c6AFce3AD7c92f4fD7E1B8fAd9F', ['1']),
  ],
  tags: [],
}

const spaceAddressBookHandler = http.get(/\/v1\/spaces\/[^/]+\/address-book$/, () => HttpResponse.json(addressBook))

export const WithContacts: Story = {
  parameters: { msw: { handlers: [spaceAddressBookHandler, ...chainHandlers, ...defaultSetup.handlers] } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Treasury', undefined, { timeout: 10_000 })
  },
}
