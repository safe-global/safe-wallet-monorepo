import { faker } from '@faker-js/faker'
import { delay, http, HttpResponse } from 'msw'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { GATEWAY_URL } from '@/config/gateway'
import { chainBuilder } from '@/tests/builders/chains'
import { mockWallet } from '@/tests/mocks/hooks'
import { server } from '@/tests/server'
import { advanceClock, fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { useIsWalletProposerOfSafe } from '../useIsWalletProposerOfSafe'

vi.mock('@/hooks/wallets/useWallet', () => ({ default: vi.fn() }))
vi.mock('@/hooks/useChains', () => ({ useChain: vi.fn(), useHasFeature: vi.fn() }))

const { useChain } = await import('@/hooks/useChains')

describe('useIsWalletProposerOfSafe', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should, when the queue service lists the connected wallet as a proposer of the Safe, return true', async () => {
    const walletAddress = fakerChecksummedAddress()
    const safe = { chainId: '1', address: fakerChecksummedAddress() }
    const queueServiceChain = chainBuilder()
      .with({ chainId: '1', features: [FEATURES.QUEUE_SERVICE] })
      .build()
    mockWallet({ address: walletAddress })
    vi.mocked(useChain).mockImplementation((chainId: string) => (chainId === '1' ? queueServiceChain : undefined))
    const requestedProposersOf = vi.fn()
    server.use(
      http.get(`${GATEWAY_URL}/v3/chains/1/delegates`, ({ request }) => {
        requestedProposersOf(new URL(request.url).searchParams.get('safe'))
        return HttpResponse.json({
          results: [{ delegate: walletAddress, delegator: fakerChecksummedAddress(), label: faker.word.noun() }],
        })
      }),
    )

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe))

    await waitFor(() => expect(result.current).toBe(true))
    expect(requestedProposersOf).toHaveBeenCalledWith(safe.address)
  })

  it('should, when the transaction service lists the connected wallet as a proposer of the Safe, return true', async () => {
    const walletAddress = fakerChecksummedAddress()
    const safe = { chainId: '1', address: fakerChecksummedAddress() }
    const transactionServiceChain = chainBuilder().with({ chainId: '1', features: [] }).build()
    mockWallet({ address: walletAddress })
    vi.mocked(useChain).mockImplementation((chainId: string) => (chainId === '1' ? transactionServiceChain : undefined))
    const requestedProposersOf = vi.fn()
    server.use(
      http.get(`${GATEWAY_URL}/v2/chains/1/delegates`, ({ request }) => {
        requestedProposersOf(new URL(request.url).searchParams.get('safe'))
        return HttpResponse.json({
          results: [{ delegate: walletAddress, delegator: fakerChecksummedAddress(), label: faker.word.noun() }],
        })
      }),
    )

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe))

    await waitFor(() => expect(result.current).toBe(true))
    expect(requestedProposersOf).toHaveBeenCalledWith(safe.address)
  })

  it('should, when the proposers of the Safe do not include the connected wallet, return false', async () => {
    const safe = { chainId: '1', address: fakerChecksummedAddress() }
    const queueServiceChain = chainBuilder()
      .with({ chainId: '1', features: [FEATURES.QUEUE_SERVICE] })
      .build()
    mockWallet({ address: fakerChecksummedAddress() })
    vi.mocked(useChain).mockImplementation((chainId: string) => (chainId === '1' ? queueServiceChain : undefined))
    server.use(
      http.get(`${GATEWAY_URL}/v3/chains/1/delegates`, () =>
        HttpResponse.json({
          results: [
            { delegate: fakerChecksummedAddress(), delegator: fakerChecksummedAddress(), label: faker.word.noun() },
          ],
        }),
      ),
    )

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe))

    await waitFor(() => expect(result.current).toBe(false))
  })

  it('should, when the request for the proposers has no answer yet, return undefined', async () => {
    const safe = { chainId: '1', address: fakerChecksummedAddress() }
    const queueServiceChain = chainBuilder()
      .with({ chainId: '1', features: [FEATURES.QUEUE_SERVICE] })
      .build()
    mockWallet({ address: fakerChecksummedAddress() })
    vi.mocked(useChain).mockImplementation((chainId: string) => (chainId === '1' ? queueServiceChain : undefined))
    const requestedProposers = vi.fn()
    server.use(
      http.get(`${GATEWAY_URL}/v3/chains/1/delegates`, async () => {
        requestedProposers()
        await delay('infinite')
        return HttpResponse.json({ results: [] })
      }),
    )

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe))

    await waitFor(() => expect(requestedProposers).toHaveBeenCalledTimes(1))
    expect(result.current).toBeUndefined()
  })

  it('should, when the request for the proposers fails, return undefined', async () => {
    const safe = { chainId: '1', address: fakerChecksummedAddress() }
    const queueServiceChain = chainBuilder()
      .with({ chainId: '1', features: [FEATURES.QUEUE_SERVICE] })
      .build()
    mockWallet({ address: fakerChecksummedAddress() })
    vi.mocked(useChain).mockImplementation((chainId: string) => (chainId === '1' ? queueServiceChain : undefined))
    const requestedProposers = vi.fn()
    server.use(
      http.get(`${GATEWAY_URL}/v3/chains/1/delegates`, () => {
        requestedProposers()
        return new HttpResponse(null, { status: 500 })
      }),
    )

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe))
    await waitFor(() => expect(requestedProposers).toHaveBeenCalledTimes(1))
    await advanceClock(1_000)

    expect(result.current).toBeUndefined()
  })

  it('should, when told to skip, send no request and return undefined', async () => {
    const walletAddress = fakerChecksummedAddress()
    const safe = { chainId: '1', address: fakerChecksummedAddress() }
    const queueServiceChain = chainBuilder()
      .with({ chainId: '1', features: [FEATURES.QUEUE_SERVICE] })
      .build()
    mockWallet({ address: walletAddress })
    vi.mocked(useChain).mockImplementation((chainId: string) => (chainId === '1' ? queueServiceChain : undefined))
    const requestedProposers = vi.fn()
    server.use(
      http.get(`${GATEWAY_URL}/v3/chains/1/delegates`, () => {
        requestedProposers()
        return HttpResponse.json({
          results: [{ delegate: walletAddress, delegator: fakerChecksummedAddress(), label: faker.word.noun() }],
        })
      }),
    )

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe, { skip: true }))
    await advanceClock(1_000)

    expect(requestedProposers).not.toHaveBeenCalled()
    expect(result.current).toBeUndefined()
  })

  it('should, when no wallet is connected, send no request and return undefined', async () => {
    const safe = { chainId: '1', address: fakerChecksummedAddress() }
    const queueServiceChain = chainBuilder()
      .with({ chainId: '1', features: [FEATURES.QUEUE_SERVICE] })
      .build()
    mockWallet(null)
    vi.mocked(useChain).mockImplementation((chainId: string) => (chainId === '1' ? queueServiceChain : undefined))
    const requestedProposers = vi.fn()
    server.use(
      http.get(`${GATEWAY_URL}/v3/chains/1/delegates`, () => {
        requestedProposers()
        return HttpResponse.json({ results: [] })
      }),
    )

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe))
    await advanceClock(1_000)

    expect(requestedProposers).not.toHaveBeenCalled()
    expect(result.current).toBeUndefined()
  })

  it('should, when the chain of the Safe has not loaded yet, send no request and return undefined', async () => {
    const walletAddress = fakerChecksummedAddress()
    const safe = { chainId: '1', address: fakerChecksummedAddress() }
    mockWallet({ address: walletAddress })
    vi.mocked(useChain).mockReturnValue(undefined)
    const requestedProposers = vi.fn()
    server.use(
      http.get(`${GATEWAY_URL}/v2/chains/1/delegates`, () => {
        requestedProposers()
        return HttpResponse.json({
          results: [{ delegate: walletAddress, delegator: fakerChecksummedAddress(), label: faker.word.noun() }],
        })
      }),
      http.get(`${GATEWAY_URL}/v3/chains/1/delegates`, () => {
        requestedProposers()
        return HttpResponse.json({
          results: [{ delegate: walletAddress, delegator: fakerChecksummedAddress(), label: faker.word.noun() }],
        })
      }),
    )

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe))
    await advanceClock(1_000)

    expect(requestedProposers).not.toHaveBeenCalled()
    expect(result.current).toBeUndefined()
  })

  it('should, when the Safe changes to one whose proposers have not loaded yet, return undefined', async () => {
    const walletAddress = fakerChecksummedAddress()
    const loadedSafe = { chainId: '1', address: fakerChecksummedAddress() }
    const loadingSafe = { chainId: '1', address: fakerChecksummedAddress() }
    const queueServiceChain = chainBuilder()
      .with({ chainId: '1', features: [FEATURES.QUEUE_SERVICE] })
      .build()
    mockWallet({ address: walletAddress })
    vi.mocked(useChain).mockImplementation((chainId: string) => (chainId === '1' ? queueServiceChain : undefined))
    server.use(
      http.get(`${GATEWAY_URL}/v3/chains/1/delegates`, async ({ request }) => {
        if (new URL(request.url).searchParams.get('safe') === loadingSafe.address) {
          await delay('infinite')
        }
        return HttpResponse.json({
          results: [{ delegate: walletAddress, delegator: fakerChecksummedAddress(), label: faker.word.noun() }],
        })
      }),
    )
    const { result, rerender } = renderHook(({ safe }) => useIsWalletProposerOfSafe(safe), {
      initialProps: { safe: loadedSafe },
    })
    await waitFor(() => expect(result.current).toBe(true))

    rerender({ safe: loadingSafe })

    expect(result.current).toBeUndefined()
  })
})
