import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { renderHook, waitFor } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { safeItemBuilder } from '@/tests/builders/safeItem'
import { useWorkspaceTotal } from '../../../Dashboard/useWorkspaceTotal'
import { useCurrencySettings } from './useCurrencySettings'

const SPACE_ID = faker.string.uuid()
const SAFES = [safeItemBuilder().build()]

jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => ({ configs: [] }),
  useHasFeature: () => false,
}))
jest.mock('../../../../public/hooks/useSpaceMembers', () => ({ useIsAdmin: () => true }))
const mockSpaceSafes = jest.fn()
jest.mock('../../../../public/hooks/useSpaceSafes', () => ({ useSpaceSafes: () => mockSpaceSafes() }))

describe('useCurrencySettings', () => {
  beforeEach(() => {
    mockSpaceSafes.mockReturnValue({ allSafes: SAFES, isLoading: false, isError: false })
    server.use(http.get(`${GATEWAY_URL}/v1/balances/supported-fiat-codes`, () => HttpResponse.json(['USD', 'EUR'])))
  })

  it('previews the saved currency from the balances the dashboard already loaded', async () => {
    const overviewCurrencies: Array<string | null> = []
    server.use(
      http.get(`${GATEWAY_URL}/v1/balances/supported-fiat-codes`, () => HttpResponse.json(['USD', 'EUR'])),
      http.get(`${GATEWAY_URL}/v2/safes`, ({ request }) => {
        overviewCurrencies.push(new URL(request.url).searchParams.get('currency'))
        return HttpResponse.json([
          { address: { value: SAFES[0].address }, chainId: SAFES[0].chainId, fiatTotal: '1234.5' },
        ])
      }),
    )

    const { result } = renderHook(() => ({
      dashboard: useWorkspaceTotal(SAFES, 'eur'),
      settings: useCurrencySettings(SPACE_ID, 'EUR'),
    }))

    await waitFor(() => expect(result.current.settings.preview).toBe('€1,234.50'))
    expect(overviewCurrencies).toEqual(['eur'])
  })

  it('shows no total when the Safe list cannot be read', () => {
    mockSpaceSafes.mockReturnValue({ allSafes: [], isLoading: false, isError: true })

    const { result } = renderHook(() => useCurrencySettings(SPACE_ID, 'EUR'))

    expect(result.current).toEqual(expect.objectContaining({ preview: undefined, isPreviewFailed: true }))
  })

  it('shows no total when the balances cannot be read', async () => {
    server.use(http.get(`${GATEWAY_URL}/v2/safes`, () => HttpResponse.json({}, { status: 503 })))

    const { result } = renderHook(() => useCurrencySettings(SPACE_ID, 'EUR'))

    await waitFor(() => expect(result.current.isPreviewFailed).toBe(true))
    expect(result.current.preview).toBeUndefined()
  })
})
