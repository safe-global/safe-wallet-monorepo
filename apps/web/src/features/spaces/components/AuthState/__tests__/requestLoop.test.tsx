import { faker } from '@faker-js/faker'
import { delay, http, HttpResponse } from 'msw'
import { GATEWAY_URL } from '@/config/gateway'
import { AppRoutes } from '@/config/routes'
import { getStoreInstance } from '@/store'
import { useSpacePoliciesGetActivePoliciesV1Query } from '@/store/api/gateway/spacePolicies'
import { signedInAuthState } from '@/tests/builders/authState'
import { spaceBuilder } from '@/tests/builders/space'
import { server } from '@/tests/server'
import { render, screen, waitFor } from '@/tests/test-utils'
import AuthState from '../index'

const RESPONSE_DELAY_MS = 50

const USER = { id: 1, status: 1, wallets: [] }

const forbidden = () => HttpResponse.json({ message: 'Forbidden', statusCode: 403 }, { status: 403 })

const WorkspacePage = ({ spaceId }: { spaceId: string }) => {
  const { isError } = useSpacePoliciesGetActivePoliciesV1Query({ spaceId, types: ['proposer'] })
  return isError ? <p>Policies failed to load</p> : null
}

const openPageWithRefusedPolicies = (detailResponses: (() => Response | Promise<Response>)[]) => {
  const spaceId = faker.string.uuid()
  const replace = jest.fn(() => Promise.resolve(true))
  const requests = { detail: 0, policies: 0, sessionCheck: 0 }

  server.use(
    http.get(`${GATEWAY_URL}/v1/auth/me`, () => {
      requests.sessionCheck += 1
      return HttpResponse.json({ id: String(USER.id), authMethod: 'siwe' })
    }),
    http.get(`${GATEWAY_URL}/v1/users`, () => HttpResponse.json(USER)),
    http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/policies/active`, async () => {
      requests.policies += 1
      await delay(RESPONSE_DELAY_MS)
      return forbidden()
    }),
    http.get(`${GATEWAY_URL}/v1/spaces/:spaceId`, () => {
      const respond = detailResponses[Math.min(requests.detail, detailResponses.length - 1)]
      requests.detail += 1
      return respond()
    }),
    http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/*`, () => HttpResponse.json({})),
  )

  render(
    <AuthState spaceId={spaceId}>
      <WorkspacePage spaceId={spaceId} />
    </AuthState>,
    {
      routerProps: { pathname: AppRoutes.spaces.policies, query: { spaceId }, replace },
      initialReduxState: { auth: signedInAuthState() },
    },
  )

  return { requests, replace }
}

const workspace = () => HttpResponse.json(spaceBuilder().build())

const serverError = () => new HttpResponse(null, { status: 500 })

const refusedAfterTheSessionCheck = async () => {
  await delay(RESPONSE_DELAY_MS)
  return forbidden()
}

const isSessionCheckPending = () => getStoreInstance().getState().auth.isSessionCheckPending

describe('AuthState when a page request returns 403 with a valid session', () => {
  it('keeps the page and does not repeat the request while the user is still a member', async () => {
    const { requests, replace } = openPageWithRefusedPolicies([workspace])
    await waitFor(() => expect(requests.detail).toBe(2))
    await waitFor(() => expect(isSessionCheckPending()).toBe(false))

    expect(await screen.findByText('Policies failed to load')).toBeInTheDocument()
    expect(requests).toEqual({ detail: 2, policies: 1, sessionCheck: 1 })
    expect(replace).not.toHaveBeenCalled()
  })

  it('does not repeat the request when the Workspace itself fails to load', async () => {
    const { requests } = openPageWithRefusedPolicies([serverError])
    await waitFor(() => expect(requests.detail).toBe(2))
    await waitFor(() => expect(isSessionCheckPending()).toBe(false))

    expect(await screen.findByText('Policies failed to load')).toBeInTheDocument()
    expect(requests).toEqual({ detail: 2, policies: 1, sessionCheck: 1 })
  })

  it('redirects a user who was removed after the Workspace loaded', async () => {
    const { requests, replace } = openPageWithRefusedPolicies([workspace, refusedAfterTheSessionCheck])
    await waitFor(() => expect(requests.sessionCheck).toBe(2))
    await waitFor(() => expect(isSessionCheckPending()).toBe(false))

    expect(replace).toHaveBeenCalledWith(AppRoutes.welcome.spaces)
    expect(requests).toEqual({ detail: 2, policies: 1, sessionCheck: 2 })
  })
})
