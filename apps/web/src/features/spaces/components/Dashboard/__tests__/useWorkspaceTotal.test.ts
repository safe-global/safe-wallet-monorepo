import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { renderHook, waitFor } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { safeItemBuilder } from '@/tests/builders/safeItem'
import { useWorkspaceTotal } from '../useWorkspaceTotal'

jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => ({ configs: [] }),
  useHasFeature: () => false,
}))

describe('useWorkspaceTotal', () => {
  const safes = [safeItemBuilder().build()]

  it('totals the overviews fetched in the given currency', async () => {
    const fiatTotal = faker.number.float({ min: 1, max: 1_000_000, fractionDigits: 2 })
    const currencies: Array<string | null> = []
    server.use(
      http.get(`${GATEWAY_URL}/v2/safes`, ({ request }) => {
        currencies.push(new URL(request.url).searchParams.get('currency'))
        return HttpResponse.json([
          { address: { value: safes[0].address }, chainId: safes[0].chainId, fiatTotal: String(fiatTotal) },
        ])
      }),
    )

    const { result } = renderHook(() => useWorkspaceTotal(safes, 'eur'))

    await waitFor(() => expect(result.current).toEqual({ total: fiatTotal, isLoading: false, isError: false }))
    expect(currencies).toEqual(['eur'])
  })

  it('fails instead of a zero total when the overviews cannot be read', async () => {
    server.use(http.get(`${GATEWAY_URL}/v2/safes`, () => HttpResponse.json({}, { status: 503 })))

    const { result } = renderHook(() => useWorkspaceTotal(safes, 'eur'))

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.isLoading).toBe(false)
  })
})
