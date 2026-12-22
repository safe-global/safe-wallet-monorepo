import type { ReactNode } from 'react'
import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { setBaseUrl } from '@safe-global/store/gateway/cgwClient'
import { GATEWAY_URL } from '@/config/gateway'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import { signedInAuthState } from '@/tests/builders/authState'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, renderWithUserEvent, screen, waitFor } from '@/tests/test-utils'
import { MemberStatus } from '../../public/hooks/useSpaceMembers'
import SpaceAssetsPage from './Page'

jest.mock('../AuthState', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}))
jest.mock('@/services/analytics', () =>
  (
    jest.requireActual('@safe-global/test/mocks/analytics') as { createAnalyticsMock: () => object }
  ).createAnalyticsMock(),
)

const USER_ID = 7

const eventsSent = (event: object) => jest.mocked(trackEvent).mock.calls.filter(([sent]) => sent === event)

const givenMembership = (status: MemberStatus) => {
  const onMembersRequest = jest.fn()
  server.use(
    http.get(`${GATEWAY_URL}/v1/users`, () => HttpResponse.json({ id: USER_ID, status: 1, wallets: [] })),
    http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/members`, () => {
      onMembersRequest()
      return HttpResponse.json({ members: [{ id: 1, status, role: 'MEMBER', user: { id: USER_ID } }] })
    }),
    http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/safes`, () =>
      HttpResponse.json({ safes: { '1': [fakerChecksummedAddress()] } }),
    ),
    http.get(`${GATEWAY_URL}/v2/safes`, () => HttpResponse.json([])),
  )
  return onMembersRequest
}

const renderPage = (spaceId: string) =>
  renderWithUserEvent(<SpaceAssetsPage spaceId={spaceId} />, {
    routerProps: { query: { spaceId } },
    initialReduxState: { auth: signedInAuthState() },
  })

describe('SpaceAssetsPage analytics', () => {
  beforeEach(() => {
    jest.mocked(trackEvent).mockClear()
    setBaseUrl(GATEWAY_URL)
  })

  it('tracks one page view per Workspace, not again when switching tabs', async () => {
    const [spaceId, otherSpaceId] = [faker.string.uuid(), faker.string.uuid()]
    givenMembership(MemberStatus.ACTIVE)
    const { user, rerender } = renderPage(spaceId)
    await user.click(await screen.findByRole('tab', { name: 'Positions' }))
    await user.click(screen.getByRole('tab', { name: 'Tokens' }))
    await waitFor(() => expect(eventsSent(SPACE_EVENTS.ASSETS_PAGE_VIEWED)).toHaveLength(1))

    rerender(<SpaceAssetsPage spaceId={otherSpaceId} />)

    await waitFor(() =>
      expect(eventsSent(SPACE_EVENTS.ASSETS_PAGE_VIEWED)).toEqual([
        [SPACE_EVENTS.ASSETS_PAGE_VIEWED, { workspace_id: spaceId }],
        [SPACE_EVENTS.ASSETS_PAGE_VIEWED, { workspace_id: otherSpaceId }],
      ]),
    )
  })

  it('tracks no page view for a user who has not joined the Workspace', async () => {
    const onMembersRequest = givenMembership(MemberStatus.INVITED)

    renderPage(faker.string.uuid())
    await screen.findByRole('tab', { name: 'Tokens' })
    await waitFor(() => expect(onMembersRequest).toHaveBeenCalled())

    expect(eventsSent(SPACE_EVENTS.ASSETS_PAGE_VIEWED)).toEqual([])
  })

  it('tracks the Positions tab each time it is opened, with the Workspace', async () => {
    const spaceId = faker.string.uuid()
    givenMembership(MemberStatus.ACTIVE)
    const { user } = renderPage(spaceId)
    const positionsTab = await screen.findByRole('tab', { name: 'Positions' })
    const eventsBeforeOpening = eventsSent(SPACE_EVENTS.ASSETS_POSITIONS_TAB_OPENED)

    await user.click(positionsTab)
    await user.click(screen.getByRole('tab', { name: 'Tokens' }))
    await user.click(positionsTab)

    const opened = [SPACE_EVENTS.ASSETS_POSITIONS_TAB_OPENED, { workspace_id: spaceId }]
    expect(eventsBeforeOpening).toEqual([])
    expect(eventsSent(SPACE_EVENTS.ASSETS_POSITIONS_TAB_OPENED)).toEqual([opened, opened])
  })
})
