import type { FetchArgs, BaseQueryApi } from '@reduxjs/toolkit/query/react'
import * as cgwClient from './cgwClient'
import { faker } from '@faker-js/faker'

const mockRawBaseQuery = vi.hoisted(() => vi.fn())

vi.mock('@reduxjs/toolkit/query/react', async () => ({
  ...(await vi.importActual('@reduxjs/toolkit/query/react')),
  fetchBaseQuery: () => mockRawBaseQuery,
}))

describe('dynamicBaseQuery', () => {
  const api: BaseQueryApi = {
    dispatch: vi.fn(),
    getState: vi.fn(),
    abort: vi.fn(),
    signal: new AbortController().signal,
    extra: {},
    endpoint: 'testEndpoint',
    type: 'query',
  }

  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('throws an error if baseUrl is not set', async () => {
    // Note: We do NOT set baseUrl here, so it remains null by default.
    await expect(cgwClient.dynamicBaseQuery('/test', api, {})).rejects.toThrow(
      'baseUrl not set. Call setBaseUrl before using the cgwClient',
    )
  })

  it('calls rawBaseQuery with correct url when baseUrl is set and args is a string', async () => {
    mockRawBaseQuery.mockResolvedValue({ data: 'stringResult' })
    // Set the baseUrl
    cgwClient.setBaseUrl('http://example.com')

    const result = await cgwClient.dynamicBaseQuery('/test', api, {})

    expect(mockRawBaseQuery).toHaveBeenCalledWith(
      {
        method: 'GET',
        url: 'http://example.com/test',
        credentials: 'omit',
      },
      api,
      {},
    )
    expect(result).toEqual({ data: 'stringResult' })
  })

  it('calls rawBaseQuery with correct url when baseUrl is set and args is FetchArgs', async () => {
    mockRawBaseQuery.mockResolvedValue({ data: 'objectResult' })
    cgwClient.setBaseUrl('http://example.com')

    const args: FetchArgs = { url: 'endpoint', method: 'POST', body: { hello: 'world' } }
    const extraOptions = { extra: 'options' }

    const result = await cgwClient.dynamicBaseQuery(args, api, extraOptions)

    expect(mockRawBaseQuery).toHaveBeenCalledWith(
      {
        url: 'http://example.comendpoint',
        method: 'POST',
        body: { hello: 'world' },
        credentials: 'omit',
      },
      api,
      extraOptions,
    )
    expect(result).toEqual({ data: 'objectResult' })
  })

  it.each(['/v1/spaces/1/surveys/onboarding/state', '/v1/surveys/onboarding', '/v1/billing/trial-plans'])(
    'sends the session cookie to %s, which needs a signed-in user',
    async (url) => {
      mockRawBaseQuery.mockResolvedValue({ data: {} })
      cgwClient.setBaseUrl('http://example.com')

      await cgwClient.dynamicBaseQuery(url, api, {})

      expect(mockRawBaseQuery).toHaveBeenCalledWith(expect.objectContaining({ credentials: 'include' }), api, {})
    },
  )

  describe('404 as an empty list', () => {
    const subscriptionsUrl = '/v1/billing/spaces/e5bfa406-7b05-48fd-9b7e-88a1efb20495/subscriptions'
    const notFound = { error: { status: 404, data: { message: 'Not Found' } }, meta: { request: {}, response: {} } }

    beforeEach(() => cgwClient.setBaseUrl('http://example.com'))

    it('resolves a 404 on the subscriptions route as an empty list', async () => {
      mockRawBaseQuery.mockResolvedValue(notFound as never)

      const result = await cgwClient.dynamicBaseQuery({ url: subscriptionsUrl }, api, {})

      expect(result).toEqual({ data: [], meta: notFound.meta })
    })

    it('keeps the 404 for the subscriptions route with a query string as an empty list', async () => {
      mockRawBaseQuery.mockResolvedValue(notFound as never)

      const result = await cgwClient.dynamicBaseQuery({ url: `${subscriptionsUrl}?status=active` }, api, {})

      expect(result).toEqual({ data: [], meta: notFound.meta })
    })

    it('keeps a 404 on any other route as an error', async () => {
      mockRawBaseQuery.mockResolvedValue(notFound as never)

      const result = await cgwClient.dynamicBaseQuery({ url: '/v1/spaces/e5bfa406' }, api, {})

      expect(result).toEqual(notFound)
    })

    it('keeps other statuses on the subscriptions route as errors', async () => {
      const rateLimited = { error: { status: 429, data: {} }, meta: {} }
      mockRawBaseQuery.mockResolvedValue(rateLimited as never)

      const result = await cgwClient.dynamicBaseQuery({ url: subscriptionsUrl }, api, {})

      expect(result).toEqual(rateLimited)
    })
  })

  it.each([
    '/v1/auth',
    '/v1/billing/spaces/e5bfa406-7b05-48fd-9b7e-88a1efb20495/payment-links',
    '/v2/register/notifications',
    `/v2/chains/1/notifications/devices/${faker.string.uuid()}/safes/0x0000000000000000000000000000000000000000`,
    '/v2/chains/1/notifications/devices/0x0000000000000000000000000000000000000000',
  ])('calls rawBaseQuery with credentials for %s', async (url) => {
    mockRawBaseQuery.mockResolvedValue({ data: 'objectResult' })
    cgwClient.setBaseUrl('http://example.com')

    const args: FetchArgs = { url, method: 'POST', body: { hello: 'world' } }
    const extraOptions = { credentials: 'include' }

    const result = await cgwClient.dynamicBaseQuery(args, api, extraOptions)

    expect(mockRawBaseQuery).toHaveBeenCalledWith(
      {
        url: `http://example.com${url}`,
        method: 'POST',
        body: { hello: 'world' },
        credentials: 'include',
      },
      api,
      extraOptions,
    )
    expect(result).toEqual({ data: 'objectResult' })
  })

  it.each([
    '/v1/chains//about/indexing',
    '/v1/chains//safes//messages',
    '/v1/chains/1/safes//balances/usd',
    '/v1/chains//safes/0x0000000000000000000000000000000000000000/messages',
  ])('refuses to request %s', async (url) => {
    mockRawBaseQuery.mockResolvedValue({ data: 'objectResult' })
    cgwClient.setBaseUrl('http://example.com')

    const result = await cgwClient.dynamicBaseQuery(url, api, {})

    expect(mockRawBaseQuery).not.toHaveBeenCalled()
    expect(result).toEqual({
      error: { status: 'CUSTOM_ERROR', error: `Refusing to request ${url}: a path parameter is empty` },
    })
  })

  it.each([
    '/v1/chains/1/about/indexing',
    '/v1/chains/1/safes/0x0000000000000000000000000000000000000000/messages',
    // `//` inside a query string is data, not an empty path segment
    '/v1/chains/1/safes/0x0000000000000000000000000000000000000000/transactions/history?cursor=a//b',
  ])('still requests %s', async (url) => {
    mockRawBaseQuery.mockResolvedValue({ data: 'objectResult' })
    cgwClient.setBaseUrl('http://example.com')

    const result = await cgwClient.dynamicBaseQuery(url, api, {})

    expect(mockRawBaseQuery).toHaveBeenCalled()
    expect(result).toEqual({ data: 'objectResult' })
  })
})

describe('isCredentialRoute', () => {
  const CREDENTIAL_PATHS = [
    '/v1/users',
    '/v1/spaces/1/members',
    '/v1/billing/trial-plans',
    '/v1/surveys/onboarding',
    '/v1/auth/me',
    '/v2/register/notifications',
    '/v2/chains/1/notifications/devices/1',
  ]

  it.each(CREDENTIAL_PATHS)('accepts the path %s', (path) => {
    expect(cgwClient.isCredentialRoute(path)).toBe(true)
  })

  it.each(CREDENTIAL_PATHS)('accepts the full URL of %s', (path) => {
    expect(cgwClient.isCredentialRoute(`https://example.com${path}`)).toBe(true)
    expect(cgwClient.isCredentialRoute(`http://localhost:3000${path}`)).toBe(true)
  })

  it('accepts the full URL of a gateway served under a path prefix', () => {
    cgwClient.setBaseUrl('https://example.com/gateway')

    expect(cgwClient.isCredentialRoute('https://example.com/gateway/v1/spaces/1')).toBe(true)
    expect(cgwClient.isCredentialRoute('https://example.com/gateway/v1/chains/1/v1/spaces')).toBe(false)
  })

  it.each(CREDENTIAL_PATHS)('matches %s only at the start of the path', (path) => {
    expect(cgwClient.isCredentialRoute(`/v1/chains/1${path}`)).toBe(false)
    expect(cgwClient.isCredentialRoute(`https://example.com/v1/chains/1${path}`)).toBe(false)
  })

  it.each(['/v1/spaces/../1', '/v1/spaces/..', '/v1/spaces/./1', '/v1/spaces/%2E%2e/1', '/v1/spaces/.%2e?a=1'])(
    'does not match the relative path %s',
    (path) => {
      expect(cgwClient.isCredentialRoute(path)).toBe(false)
      expect(cgwClient.isCredentialRoute(`https://example.com${path}`)).toBe(false)
    },
  )

  it.each(['/v1/spaces/a..b', '/v1/spaces/1?cursor=a..b'])('matches %s', (path) => {
    expect(cgwClient.isCredentialRoute(path)).toBe(true)
  })
})
