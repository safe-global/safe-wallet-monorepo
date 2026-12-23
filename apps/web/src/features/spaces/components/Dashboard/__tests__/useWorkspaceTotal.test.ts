import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { renderHook, waitFor } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import useChains from '@/hooks/useChains'
import { chainBuilder } from '@/tests/builders/chains'
import { portfolioSummaryBuilder } from '@/tests/builders/portfolioSummary'
import { safeItemBuilder } from '@/tests/builders/safeItem'
import { useWorkspaceTotal } from '../useWorkspaceTotal'

jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: jest.fn(),
  useHasFeature: () => false,
}))

const SUMMARIES_URL = `${GATEWAY_URL}/v2/portfolio/summaries`

describe('useWorkspaceTotal', () => {
  const safes = [safeItemBuilder().build()]
  const [{ chainId, address }] = safes

  beforeEach(() => {
    jest.mocked(useChains).mockReturnValue({ configs: [chainBuilder().with({ chainId, isTestnet: false }).build()] })
  })

  it('totals the summaries fetched in the given currency', async () => {
    const fiatTotal = faker.number.float({ min: 1, max: 1_000_000, fractionDigits: 2 })
    const currencies: Array<string | null> = []
    server.use(
      http.get(SUMMARIES_URL, ({ request }) => {
        currencies.push(new URL(request.url).searchParams.get('currency'))
        return HttpResponse.json([
          portfolioSummaryBuilder()
            .with({ chainId, address, fiatTotal: String(fiatTotal) })
            .build(),
        ])
      }),
    )

    const { result } = renderHook(() => useWorkspaceTotal(safes, 'eur'))

    await waitFor(() =>
      expect(result.current).toEqual(expect.objectContaining({ total: fiatTotal, isLoading: false, isError: false })),
    )
    expect(currencies).toEqual(['eur'])
  })

  it('reports an error when the summaries cannot be read, and reads them again on refetch', async () => {
    const fiatTotal = faker.number.float({ min: 1, max: 1_000_000, fractionDigits: 2 })
    server.use(http.get(SUMMARIES_URL, () => HttpResponse.json({}, { status: 503 })))

    const { result } = renderHook(() => useWorkspaceTotal(safes, 'eur'))

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.isLoading).toBe(false)

    server.use(
      http.get(SUMMARIES_URL, () =>
        HttpResponse.json([
          portfolioSummaryBuilder()
            .with({ chainId, address, fiatTotal: String(fiatTotal) })
            .build(),
        ]),
      ),
    )
    result.current.refetch()

    await waitFor(() =>
      expect(result.current).toEqual(expect.objectContaining({ total: fiatTotal, isLoading: false, isError: false })),
    )
  })
})
