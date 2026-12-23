import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import type { SafeOverview } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { GATEWAY_URL } from '@/config/gateway'
import useChains from '@/hooks/useChains'
import { chainBuilder } from '@/tests/builders/chains'
import { portfolioSummaryBuilder } from '@/tests/builders/portfolioSummary'
import { server } from '@/tests/server'
import { renderHook, waitFor } from '@/tests/test-utils'
import { useLockedSafeBarItem } from '../useLockedSafeBarItem'

jest.mock('@/hooks/useCurrency')
jest.mock('@/hooks/useChains', () => ({ __esModule: true, default: jest.fn() }))

const chainId = '1'
const randomAddress = () => checksumAddress(faker.finance.ethereumAddress())

const buildOverview = (safeAddress: string, owners: string[], threshold: number): SafeOverview => ({
  address: { value: safeAddress },
  chainId,
  threshold,
  owners: owners.map((value) => ({ value })),
  fiatTotal: '1234.56',
  queued: 2,
})

const renderLockedItem = (safeAddress: string, name?: string) =>
  renderHook(() => useLockedSafeBarItem({ chainId, safeAddress }), {
    initialReduxState: name ? { addressBook: { [chainId]: { [safeAddress]: name } } } : undefined,
  })

describe('useLockedSafeBarItem', () => {
  beforeEach(() => {
    jest.mocked(useChains).mockReturnValue({ configs: [chainBuilder().with({ chainId, features: [] }).build()] })
  })

  it('builds the item of the flow Safe from its overview and summary, so signers see which Safe they sign with', async () => {
    const safeAddress = randomAddress()
    const owners = [randomAddress(), randomAddress(), randomAddress()]
    const fiatTotal = faker.finance.amount()
    server.use(
      http.get(`${GATEWAY_URL}/v2/safes`, () => HttpResponse.json([buildOverview(safeAddress, owners, 2)])),
      http.get(`${GATEWAY_URL}/v2/portfolio/summaries`, () =>
        HttpResponse.json([portfolioSummaryBuilder().with({ chainId, address: safeAddress, fiatTotal }).build()]),
      ),
    )

    const { result } = renderLockedItem(safeAddress, 'Treasury')

    await waitFor(() => expect(result.current.item.threshold).toBe(2))
    await waitFor(() => expect(result.current.item.balance).toBe(fiatTotal))
    expect(result.current.item).toMatchObject({
      id: `${chainId}:${safeAddress}`,
      address: safeAddress,
      name: 'Treasury',
      owners: owners.length,
    })
    expect(result.current.chain.chainId).toBe(chainId)
    expect(result.current.item.chains).toEqual([result.current.chain])
  })

  it('leaves the name empty for a Safe with no name, so only the address shows', async () => {
    const safeAddress = randomAddress()
    server.use(http.get(`${GATEWAY_URL}/v2/safes`, () => HttpResponse.json([buildOverview(safeAddress, [], 1)])))

    const { result } = renderLockedItem(safeAddress)

    await waitFor(() => expect(result.current.item.threshold).toBe(1))
    expect(result.current.item.name).toBe('')
    expect(result.current.item.address).toBe(safeAddress)
  })

  it('keeps a long name whole for the view to truncate', async () => {
    const safeAddress = randomAddress()
    const longName = faker.string.alpha(120)
    server.use(http.get(`${GATEWAY_URL}/v2/safes`, () => HttpResponse.json([buildOverview(safeAddress, [], 1)])))

    const { result } = renderLockedItem(safeAddress, longName)

    await waitFor(() => expect(result.current.item.threshold).toBe(1))
    expect(result.current.item.name).toBe(longName)
  })
})
