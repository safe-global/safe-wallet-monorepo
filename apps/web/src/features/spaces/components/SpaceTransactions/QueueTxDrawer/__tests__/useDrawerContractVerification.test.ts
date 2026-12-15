import { http, HttpResponse } from 'msw'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { transactionDataBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import type { CounterpartyAnalysisRequestDto } from '@safe-global/store/gateway/AUTO_GENERATED/safe-shield'
import { useDrawerContractVerification } from '../hooks/useDrawerContractVerification'
import type { DrawerTxSource } from '../types'
import { customTxInfo, drawerSource, queuedTx, transferTxInfo } from '../utils/test-helpers'

const mockPro = { hasProFeatures: true, isLoading: false }
jest.mock('@/features/spaces/public/hooks/useSafeProAccess', () => ({ useSafeProAccess: () => mockPro }))

const COUNTERPARTY_URL = `${GATEWAY_URL}/v1/chains/:chainId/security/:safeAddress/counterparty-analysis`
const contract = fakerChecksummedAddress()
const hexData = '0x095ea7b3'

const verifiedResponse = {
  recipient: {},
  deadlock: {},
  contract: {
    [contract]: {
      CONTRACT_VERIFICATION: [{ type: 'VERIFIED', severity: 'OK', title: 'Verified contract', description: '' }],
    },
  },
}

const contractCallSource = (overrides: Partial<DrawerTxSource> = {}, to = contract): DrawerTxSource =>
  drawerSource(queuedTx(customTxInfo({ methodName: 'approve' })), {
    details: transactionDetailsBuilder()
      .with({
        txData: transactionDataBuilder()
          .with({ to: { value: to }, value: '0', hexData, operation: 0 })
          .build(),
      })
      .build(),
    ...overrides,
  })

const verify = (source: DrawerTxSource) => renderHook(() => useDrawerContractVerification(source)).result

describe('useDrawerContractVerification', () => {
  const requests: CounterpartyAnalysisRequestDto[] = []

  beforeEach(() => {
    requests.length = 0
    mockPro.hasProFeatures = true
    mockPro.isLoading = false
    server.use(
      http.post(COUNTERPARTY_URL, async ({ request }) => {
        requests.push((await request.json()) as CounterpartyAnalysisRequestDto)
        return HttpResponse.json(verifiedResponse)
      }),
    )
  })

  it("analyses the contract call and returns Safe Shield's contract results", async () => {
    const result = verify(contractCallSource())

    await waitFor(() => expect(result.current).toEqual([verifiedResponse.contract, undefined, false]))
    expect(requests).toEqual([{ to: contract, value: '0', data: hexData, operation: 0 }])
  })

  it('analyses again when the drawer switches to another transaction', async () => {
    const other = fakerChecksummedAddress()
    const { result, rerender } = renderHook(({ source }) => useDrawerContractVerification(source), {
      initialProps: { source: contractCallSource() },
    })
    await waitFor(() => expect(result.current?.[2]).toBe(false))

    rerender({ source: contractCallSource({}, other) })

    await waitFor(() => expect(requests.map(({ to }) => to)).toEqual([contract, other]))
  })

  it('is loading until the analysis answers', () => {
    expect(verify(contractCallSource()).current).toEqual([undefined, undefined, true])
  })

  it('returns an error when the analysis fails', async () => {
    server.use(http.post(COUNTERPARTY_URL, () => new HttpResponse(null, { status: 500 })))

    const result = verify(contractCallSource())

    await waitFor(() => expect(result.current?.[1]).toBeInstanceOf(Error))
  })

  it('does not run without Pro access', () => {
    mockPro.hasProFeatures = false

    expect(verify(contractCallSource()).current).toBeUndefined()
    expect(requests).toHaveLength(0)
  })

  it('is loading while Pro access is still unknown', () => {
    mockPro.isLoading = true
    mockPro.hasProFeatures = false

    expect(verify(contractCallSource()).current).toEqual([undefined, undefined, true])
  })

  it('does not run before the details load', () => {
    expect(verify(contractCallSource({ details: undefined, detailsLoading: true })).current).toBeUndefined()
    expect(requests).toHaveLength(0)
  })

  it('does not run for transactions without a contract call section', () => {
    expect(verify(drawerSource(queuedTx(transferTxInfo({ type: 'NATIVE_COIN', value: '1' })))).current).toBeUndefined()
    expect(requests).toHaveLength(0)
  })
})
