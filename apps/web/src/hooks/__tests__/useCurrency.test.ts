import { faker } from '@faker-js/faker'
import { delay, http, HttpResponse } from 'msw'
import { act, renderHook, waitFor } from '@/tests/test-utils'
import { cgwApi, useSpaceSettingsGetV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { getStoreInstance } from '@/store'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { signedInAuthState } from '@/tests/builders/authState'
import { FEATURES } from '@safe-global/utils/utils/chains'
import useCurrency from '@/hooks/useCurrency'
import { initialState as initialSettings } from '@/store/settingsSlice'

const mockUseHasFeature = jest.fn()
jest.mock('@/hooks/useChains', () => ({
  useHasFeature: (feature: FEATURES) => mockUseHasFeature(feature),
}))

const SPACE_ID = faker.string.uuid()
const SETTINGS_URL = `${GATEWAY_URL}/v1/spaces/${SPACE_ID}/settings`

const renderOptions = (query: Record<string, string>) => ({
  routerProps: { query },
  initialReduxState: {
    auth: signedInAuthState(),
    settings: { ...initialSettings, currency: 'gbp' },
  },
})

const renderCurrency = (query: Record<string, string>) => renderHook(() => useCurrency(), renderOptions(query))

const serveSettings = (response: () => Response | Promise<Response>) => {
  const requests: string[] = []
  server.use(
    http.get(SETTINGS_URL, ({ request }) => {
      requests.push(request.url)
      return response()
    }),
  )
  return requests
}

describe('useCurrency', () => {
  beforeEach(() => {
    mockUseHasFeature.mockImplementation((feature) => feature === FEATURES.WORKSPACE_REPORTS)
  })

  it('uses the Workspace currency inside a Workspace', async () => {
    serveSettings(() => HttpResponse.json({ currency: 'EUR' }))

    const { result } = renderCurrency({ spaceId: SPACE_ID })

    await waitFor(() => expect(result.current).toBe('eur'))
  })

  it('is unknown while the Workspace settings load', async () => {
    const requests = serveSettings(async () => {
      await delay('infinite')
      return HttpResponse.json({ currency: 'EUR' })
    })

    const { result } = renderCurrency({ spaceId: SPACE_ID })

    await waitFor(() => expect(requests).toHaveLength(1))
    expect(result.current).toBeUndefined()
  })

  it('is unknown while the Workspace reports flag loads', () => {
    mockUseHasFeature.mockReturnValue(undefined)

    const { result } = renderCurrency({ spaceId: SPACE_ID })

    expect(result.current).toBeUndefined()
  })

  it('uses the user currency outside a Workspace', () => {
    const requests = serveSettings(() => HttpResponse.json({ currency: 'EUR' }))

    const { result } = renderCurrency({})

    expect(result.current).toBe('gbp')
    expect(requests).toEqual([])
  })

  it('uses the user currency and asks for no Workspace settings while the flag is off', async () => {
    mockUseHasFeature.mockReturnValue(false)
    const { result } = renderCurrency({ spaceId: SPACE_ID })

    expect(result.current).toBe('gbp')
    // A query that is not skipped starts when the hook mounts, so an uninitialized one asked for nothing
    const settings = cgwApi.endpoints.spaceSettingsGetV1.select({ spaceId: SPACE_ID })(getStoreInstance().getState())
    expect(settings.isUninitialized).toBe(true)
  })

  it('falls back to the user currency when the Workspace settings cannot be read', async () => {
    server.use(http.get(`${GATEWAY_URL}/v1/auth/me`, () => HttpResponse.json({ id: faker.string.uuid() })))
    const requests = serveSettings(() =>
      HttpResponse.json({ message: 'User is not a member of this workspace' }, { status: 403 }),
    )

    const { result } = renderCurrency({ spaceId: SPACE_ID })

    await waitFor(() => expect(result.current).toBe('gbp'))
    expect(requests.length).toBeGreaterThan(0)
  })

  it('keeps the Workspace currency when a refetch of its settings fails', async () => {
    let isFailing = false
    serveSettings(() =>
      isFailing
        ? HttpResponse.json({ message: 'Internal error' }, { status: 500 })
        : HttpResponse.json({ currency: 'EUR' }),
    )
    const { result } = renderHook(
      () => ({ currency: useCurrency(), settings: useSpaceSettingsGetV1Query({ spaceId: SPACE_ID }) }),
      renderOptions({ spaceId: SPACE_ID }),
    )
    await waitFor(() => expect(result.current.currency).toBe('eur'))

    isFailing = true
    await act(async () => {
      await result.current.settings.refetch()
    })

    await waitFor(() => expect(result.current.settings.isError).toBe(true))
    expect(result.current.currency).toBe('eur')
  })
})
