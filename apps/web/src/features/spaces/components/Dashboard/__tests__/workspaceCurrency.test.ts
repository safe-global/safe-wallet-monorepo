import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { renderHook, waitFor } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { chainBuilder } from '@/tests/builders/chains'
import { signedInAuthState } from '@/tests/builders/authState'
import { FEATURES } from '@safe-global/utils/utils/chains'
import useCurrency from '@/hooks/useCurrency'
import { safeItemBuilder } from '@/tests/builders/safeItem'
import { initialState as initialSettings } from '@/store/settingsSlice'
import { useWorkspaceTotal } from '../useWorkspaceTotal'

const mockUseHasFeature = jest.fn()
const mockUseChains = jest.fn()
jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => mockUseChains(),
  useHasFeature: (feature: FEATURES) => mockUseHasFeature(feature),
}))

const SPACE_ID = faker.string.uuid()

describe('Workspace total in the Workspace currency', () => {
  beforeEach(() => {
    mockUseHasFeature.mockImplementation((feature) => feature === FEATURES.WORKSPACE_REPORTS)
  })

  it('fetches balances only in the Workspace currency, none in the user currency while it loads', async () => {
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
    const summaryCurrencies: Array<string | null> = []
    server.use(
      http.get(`${GATEWAY_URL}/v2/portfolio/summaries`, ({ request }) => {
        summaryCurrencies.push(new URL(request.url).searchParams.get('currency'))
        return HttpResponse.json([])
      }),
    )
    const safes = [safeItemBuilder().build()]
    mockUseChains.mockReturnValue({ configs: [chainBuilder().with({ chainId: safes[0].chainId }).build()] })

    renderHook(() => useWorkspaceTotal(safes, useCurrency()), {
      routerProps: { query: { spaceId: SPACE_ID } },
      initialReduxState: {
        auth: signedInAuthState(),
        settings: { ...initialSettings, currency: 'usd' },
      },
    })
    await waitFor(() => expect(isSettingsRequested).toBe(true))
    expect(summaryCurrencies).toEqual([])

    releaseSettings()

    await waitFor(() => expect(summaryCurrencies).toEqual(['eur']))
  })
})
