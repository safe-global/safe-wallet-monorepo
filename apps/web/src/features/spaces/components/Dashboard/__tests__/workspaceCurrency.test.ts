import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { renderHook, waitFor } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { signedInAuthState } from '@/tests/builders/authState'
import { FEATURES } from '@safe-global/utils/utils/chains'
import useCurrency from '@/hooks/useCurrency'
import { safeItemBuilder } from '@/tests/builders/safeItem'
import { initialState as initialSettings } from '@/store/settingsSlice'
import { useWorkspaceTotal } from '../useWorkspaceTotal'

const mockUseHasFeature = jest.fn()
jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => ({ configs: [] }),
  useHasFeature: (feature: FEATURES) => mockUseHasFeature(feature),
}))

const SPACE_ID = faker.string.uuid()

describe('Workspace total in the Workspace currency', () => {
  beforeEach(() => {
    mockUseHasFeature.mockImplementation((feature) => feature === FEATURES.WORKSPACE_REPORTS)
  })

  it('fetches no balances in the user currency while the Workspace currency loads', async () => {
    let releaseSettings = () => {}
    let isSettingsRequested = false
    const settingsLoaded = new Promise<void>((resolve) => (releaseSettings = resolve))
    server.use(
      http.get(`${GATEWAY_URL}/v1/spaces/${SPACE_ID}/settings`, async () => {
        isSettingsRequested = true
        await settingsLoaded
        return HttpResponse.json({ currency: 'EUR' })
      }),
    )
    const overviewCurrencies: Array<string | null> = []
    server.use(
      http.get(`${GATEWAY_URL}/v2/safes`, ({ request }) => {
        overviewCurrencies.push(new URL(request.url).searchParams.get('currency'))
        return HttpResponse.json([])
      }),
    )
    const safes = [safeItemBuilder().build()]

    renderHook(() => useWorkspaceTotal(safes, useCurrency()), {
      routerProps: { query: { spaceId: SPACE_ID } },
      initialReduxState: {
        auth: signedInAuthState(),
        settings: { ...initialSettings, currency: 'usd' },
      },
    })
    await waitFor(() => expect(isSettingsRequested).toBe(true))
    expect(overviewCurrencies).toEqual([])

    releaseSettings()

    // In request order, so a request in the user currency at any time would come first
    await waitFor(() => expect(overviewCurrencies).toEqual(['eur']))
  })
})
