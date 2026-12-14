import type { Meta, StoryObj } from '@storybook/react'
import { http, HttpResponse } from 'msw'
import { getAddress, id } from 'ethers'
import { MOCK_SPACE_ID } from '@/stories/mocks/ids'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { SAFE_ACCOUNTS_LIMIT } from '../../constants'
import AddAccounts from '.'

const CHAIN_ID = '1'
const MY_ACCOUNTS_COUNT = 4

const makeAddress = (seed: number) => getAddress(`0x${id(`safe-${seed}`).slice(-40)}`)

const makeAddresses = (count: number, offset = 0) =>
  Array.from({ length: count }, (_, i) => makeAddress(i + 1 + offset))

const overviewHandler = http.get(/\/v[12]\/safes$/, ({ request }) => {
  const safes = new URL(request.url).searchParams.get('safes')?.split(',') ?? []
  return HttpResponse.json(
    safes.map((key, i) => {
      const [chainId, address] = key.split(':')
      return {
        address: { value: address, name: null, logoUri: null },
        chainId,
        threshold: (i % 3) + 1,
        owners: [{ value: address, name: null, logoUri: null }],
        fiatTotal: String((i + 1) * 1250.5),
        queued: i % 4 === 0 ? 1 : 0,
        awaitingConfirmation: null,
      }
    }),
  )
})

const createSetup = (workspaceCount: number) => {
  const workspaceAddresses = makeAddresses(workspaceCount)
  const myAddresses = makeAddresses(MY_ACCOUNTS_COUNT, 1000)

  const setup = createMockStory({
    scenario: 'efSafe',
    wallet: 'owner',
    authenticated: true,
    shadcn: true,
    query: { spaceId: MOCK_SPACE_ID },
    store: {
      addedSafes: {
        [CHAIN_ID]: Object.fromEntries(myAddresses.map((address) => [address, { owners: [], threshold: 1 }])),
      },
    },
  })
  const handlers = [
    overviewHandler,
    http.get(/\/v1\/spaces\/[^/]+\/safes$/, () => HttpResponse.json({ safes: { [CHAIN_ID]: workspaceAddresses } })),
    http.get(/\/v1\/spaces\/[^/]+\/address-book$/, () =>
      HttpResponse.json({
        spaceUuid: MOCK_SPACE_ID,
        data: workspaceAddresses.map((address, i) => ({
          address,
          name: `Workspace Safe ${i + 1}`,
          chainIds: [CHAIN_ID],
          tagIds: [],
          createdBy: 'admin@example.com',
          lastUpdatedBy: 'admin@example.com',
        })),
      }),
    ),
  ]
  return { ...setup, parameters: { ...setup.parameters, msw: { handlers: [...handlers, ...setup.handlers] } } }
}

const twentySafes = createSetup(20)
const atLimit = createSetup(SAFE_ACCOUNTS_LIMIT)

type AddAccountsArgs = NonNullable<Parameters<typeof AddAccounts>[0]>

const meta = {
  title: 'Features/Spaces/AddAccounts',
  component: AddAccounts,
  args: { externalOpen: true, onExternalClose: () => {} },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<AddAccountsArgs>

export default meta
type Story = StoryObj<AddAccountsArgs>

export const TwentyWorkspaceSafes: Story = {
  parameters: { ...twentySafes.parameters },
  decorators: [twentySafes.decorator],
}

export const AtSafeLimit: Story = {
  parameters: { ...atLimit.parameters },
  decorators: [atLimit.decorator],
}
