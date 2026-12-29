import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import type { Balances } from '@safe-global/store/gateway/AUTO_GENERATED/balances'
import type { Portfolio } from '@safe-global/store/gateway/AUTO_GENERATED/portfolios'
import type { GetSpaceSafeResponse } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { GATEWAY_URL } from '@/config/gateway'
import { signedInAuthState } from '@/tests/builders/authState'
import { balanceBuilder, nativeTokenBuilder } from '@/tests/builders/balances'
import { chainBuilder } from '@/tests/builders/chains'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, renderWithUserEvent, screen, within } from '@/tests/test-utils'
import SpaceAssets from './SpaceAssets'

jest.mock('@/hooks/useCurrency')

const CHAIN_ID = '1'

const ethBalances = (fiatBalance: string): Balances => ({
  fiatTotal: fiatBalance,
  items: [
    balanceBuilder()
      .with({ balance: '1000000000000000000', fiatBalance, tokenInfo: nativeTokenBuilder().build() })
      .build(),
  ],
})

const ethPortfolio = (fiatBalance: string): Portfolio => ({
  totalBalanceFiat: fiatBalance,
  totalTokenBalanceFiat: fiatBalance,
  totalPositionsBalanceFiat: '0',
  tokenBalances: [
    {
      tokenInfo: { ...nativeTokenBuilder().build(), chainId: CHAIN_ID, trusted: true },
      balance: '1000000000000000000',
      balanceFiat: fiatBalance,
    },
  ],
  positionBalances: [],
})

const spaceSafesHandlers = (safes: string[]) => [
  http.get<never, never, GetSpaceSafeResponse>(`${GATEWAY_URL}/v1/spaces/:spaceId/safes`, () =>
    HttpResponse.json({ safes: { [CHAIN_ID]: safes } }),
  ),
  http.get(`${GATEWAY_URL}/v2/safes`, () => HttpResponse.json([])),
]

const renderSpaceAssets = (names: Record<string, string>) =>
  renderWithUserEvent(<SpaceAssets />, {
    routerProps: { query: { spaceId: faker.string.uuid() } },
    initialReduxState: { auth: signedInAuthState(), addressBook: { [CHAIN_ID]: names } },
  })

const totals = () => within(screen.getByTestId('space-assets-totals'))

const unavailableSafes = () =>
  within(screen.getByRole('list', { name: "Safe accounts that couldn't be loaded" })).getAllByRole('listitem')

describe('SpaceAssets with the gateway balances', () => {
  const treasury = fakerChecksummedAddress()
  const operations = fakerChecksummedAddress()

  const givenBalances = (isOperationsDown: () => boolean) =>
    server.use(
      ...spaceSafesHandlers([treasury, operations]),
      http.get<{ safeAddress: string }>(
        `${GATEWAY_URL}/v1/chains/${CHAIN_ID}/safes/:safeAddress/balances/:currency`,
        ({ params }) => {
          if (params.safeAddress === treasury) {
            return HttpResponse.json(ethBalances('2000'))
          }
          if (isOperationsDown()) {
            return new HttpResponse(null, { status: 500 })
          }
          return HttpResponse.json(ethBalances('1000'))
        },
      ),
    )

  it('lists the Safe whose balances failed in the alert and notes it under the totals', async () => {
    givenBalances(() => true)

    const { user } = renderSpaceAssets({ [treasury]: 'Treasury', [operations]: 'Operations' })
    await user.click(await screen.findByTestId('unavailable-safes-alert'))

    const listed = unavailableSafes()
    expect(listed).toHaveLength(1)
    expect(listed[0]).toHaveTextContent('Operations')
    expect(listed[0]).toHaveTextContent('on Ethereum')
    expect(totals().getByText(/couldn.t be loaded/)).toBeInTheDocument()
    expect(totals().getAllByText('$ 2,000.00')).toHaveLength(2)
  })

  it('counts the Safe and drops the alert once Reload loads its balances', async () => {
    let isOperationsDown = true
    givenBalances(() => isOperationsDown)
    const { user } = renderSpaceAssets({ [treasury]: 'Treasury', [operations]: 'Operations' })
    await user.click(await screen.findByTestId('unavailable-safes-alert'))

    isOperationsDown = false
    await user.click(screen.getByRole('button', { name: 'Reload' }))

    expect(await totals().findAllByText('$ 3,000.00')).toHaveLength(2)
    expect(screen.queryByTestId('unavailable-safes-alert')).not.toBeInTheDocument()
    expect(totals().queryByText(/couldn.t be loaded/)).not.toBeInTheDocument()
  })
})

describe('SpaceAssets with the gateway portfolio', () => {
  const treasury = fakerChecksummedAddress()
  const ethereum = chainBuilder()
    .with({ chainId: CHAIN_ID, chainName: 'Ethereum', features: [FEATURES.PORTFOLIO_ENDPOINT, FEATURES.POSITIONS] })
    .build()

  const givenPortfolio = (isPortfolioDown: () => boolean) =>
    server.use(
      http.get(`${GATEWAY_URL}/v2/chains`, () =>
        HttpResponse.json({ count: 1, next: null, previous: null, results: [ethereum] }),
      ),
      ...spaceSafesHandlers([treasury]),
      http.get(`${GATEWAY_URL}/v1/portfolio/:address`, () =>
        isPortfolioDown() ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(ethPortfolio('2500')),
      ),
      http.get(`${GATEWAY_URL}/v1/chains/${CHAIN_ID}/safes/:safeAddress/balances/:currency`, () =>
        HttpResponse.json(ethBalances('2000')),
      ),
    )

  it('counts the tokens from the Transaction Service and lists the Safe whose portfolio failed', async () => {
    givenPortfolio(() => true)

    const { user } = renderSpaceAssets({ [treasury]: 'Treasury' })
    await user.click(await screen.findByTestId('unavailable-safes-alert'))

    const listed = unavailableSafes()
    expect(listed).toHaveLength(1)
    expect(listed[0]).toHaveTextContent('Treasury')
    expect(listed[0]).toHaveTextContent('on Ethereum')
    expect(totals().getByText(/couldn.t be loaded/)).toBeInTheDocument()
    expect(totals().getAllByText('$ 2,000.00')).toHaveLength(2)
  })

  it('takes the portfolio and drops the alert once Reload loads it', async () => {
    let isPortfolioDown = true
    givenPortfolio(() => isPortfolioDown)
    const { user } = renderSpaceAssets({ [treasury]: 'Treasury' })
    await user.click(await screen.findByTestId('unavailable-safes-alert'))

    isPortfolioDown = false
    await user.click(screen.getByRole('button', { name: 'Reload' }))

    expect(await totals().findAllByText('$ 2,500.00')).toHaveLength(2)
    expect(screen.queryByTestId('unavailable-safes-alert')).not.toBeInTheDocument()
    expect(totals().queryByText(/couldn.t be loaded/)).not.toBeInTheDocument()
  })
})
