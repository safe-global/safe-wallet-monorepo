import { faker } from '@faker-js/faker'
import { formatPercentage, shortenAddress } from '@safe-global/utils/utils/formatters'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import { balanceBuilder, erc20TokenBuilder } from '@/tests/builders/balances'
import { chainBuilder } from '@/tests/builders/chains'
import { safeItemBuilder } from '@/tests/builders/safeItem'
import { fireEvent, render, renderWithUserEvent, screen, within } from '@/tests/test-utils'
import type { SafeAssets as SafeAssetsResult } from '../../hooks/useSafeAssets'
import SpaceAssets from './SpaceAssets'

jest.mock('@/services/analytics', () =>
  (
    jest.requireActual('@safe-global/test/mocks/analytics') as { createAnalyticsMock: () => object }
  ).createAnalyticsMock(),
)
jest.mock('../../public/hooks/useSpaceSafes', () => ({ useSpaceSafes: jest.fn() }))
jest.mock('../../hooks/useSafeAssets', () => ({ __esModule: true, default: jest.fn() }))
jest.mock('@/hooks/useChains', () => ({ __esModule: true, default: jest.fn(), useChain: jest.fn() }))
jest.mock('@/hooks/useAllAddressBooks', () => ({
  useSafeNameResolver: () => (_address: string, _chainId: string, preferredName?: string) => preferredName ?? '',
}))
const mockUseCurrency = jest.fn()
jest.mock('@/hooks/useCurrency', () => ({ __esModule: true, default: () => mockUseCurrency() }))

const mockUseSpaceSafes = jest.requireMock('../../public/hooks/useSpaceSafes').useSpaceSafes as jest.Mock
const mockUseSafeAssets = jest.requireMock('../../hooks/useSafeAssets').default as jest.Mock
const mockUseChains = jest.requireMock('@/hooks/useChains').default as jest.Mock
const mockUseChain = jest.requireMock('@/hooks/useChains').useChain as jest.Mock

const ETHEREUM = chainBuilder().with({ chainId: '1', chainName: 'Ethereum' }).build()
const GNOSIS = chainBuilder().with({ chainId: '100', chainName: 'Gnosis Chain' }).build()

const TRUSTED = { trusted: true }

const token = (symbol: string, fiatBalance: string) =>
  balanceBuilder()
    .with({
      balance: '1000000',
      fiatBalance,
      tokenInfo: {
        ...erc20TokenBuilder()
          .with({ symbol, name: `${symbol} token`, decimals: 6 })
          .build(),
        ...TRUSTED,
      },
    })
    .build()

const loaded = (...items: ReturnType<typeof token>[]): SafeAssetsResult => ({
  balances: { items, fiatTotal: '0' },
  protocols: [],
  isDeployed: true,
  isUnsupported: false,
  isLoading: false,
  isFetching: false,
  refetch: jest.fn(),
})

const failed = (refetch = jest.fn()): SafeAssetsResult => ({
  isDeployed: true,
  isUnsupported: false,
  isLoading: false,
  isFetching: false,
  error: new Error('Unreachable'),
  refetch,
})

const givenSpaceSafes = (...safes: { address: string; chainId: string; name?: string }[]) =>
  mockUseSpaceSafes.mockReturnValue({
    allSafes: safes.map((safe) =>
      safeItemBuilder()
        .with({ name: undefined, ...safe })
        .build(),
    ),
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  })

const givenAssets = (byChainAndAddress: Record<string, SafeAssetsResult>) =>
  mockUseSafeAssets.mockImplementation(
    ({ chainId, address }: { chainId: string; address: string }) => byChainAndAddress[`${chainId}:${address}`],
  )

const withChange = (balance: ReturnType<typeof token>, fiatBalance24hChange: string) => ({
  ...balance,
  fiatBalance24hChange,
})

const totals = () => within(screen.getByTestId('space-assets-totals'))

const unavailableSafes = () => screen.getByRole('list', { name: "Safe accounts that couldn't be loaded" })

const chooseFilter = async (menu: string, option: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Filter' }))
  fireEvent.click(await screen.findByRole('menuitem', { name: menu }))
  fireEvent.click(await screen.findByRole('menuitemcheckbox', { name: new RegExp(`^${option}`) }))
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
}

const holderRows = () => screen.getAllByTestId('space-assets-holder')

describe('SpaceAssets', () => {
  const treasury = faker.finance.ethereumAddress()
  const ops = faker.finance.ethereumAddress()

  beforeEach(() => {
    jest.clearAllMocks()
    mockUseChains.mockReturnValue({ configs: [ETHEREUM, GNOSIS], loading: false })
    mockUseChain.mockReset()
    mockUseCurrency.mockReturnValue('usd')
  })

  it('says the Space has no Safe accounts yet', () => {
    givenSpaceSafes()

    render(<SpaceAssets />)

    expect(screen.getByText('No Safe accounts yet')).toBeInTheDocument()
  })

  it('reloads the Space Safe accounts after they failed to load', async () => {
    const refetch = jest.fn()
    mockUseSpaceSafes.mockReturnValue({ allSafes: [], isLoading: false, isError: true, refetch })

    const { user } = renderWithUserEvent(<SpaceAssets />)
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(refetch).toHaveBeenCalled()
  })

  it('does not track the Positions tab again when the Safes load after a failed refresh', async () => {
    givenSpaceSafes({ address: treasury, chainId: '1' })
    givenAssets({ [`1:${treasury}`]: loaded(token('ETH', '3000')) })
    const { user, rerender } = renderWithUserEvent(<SpaceAssets />)
    await user.click(screen.getByRole('tab', { name: 'Positions' }))

    mockUseSpaceSafes.mockReturnValue({ allSafes: [], isLoading: false, isError: true, refetch: jest.fn() })
    rerender(<SpaceAssets />)
    givenSpaceSafes({ address: treasury, chainId: '1' })
    rerender(<SpaceAssets />)

    expect(screen.getByRole('tab', { name: 'Positions', selected: true })).toBeInTheDocument()
    expect(
      jest.mocked(trackEvent).mock.calls.filter(([event]) => event === SPACE_EVENTS.ASSETS_POSITIONS_TAB_OPENED),
    ).toHaveLength(1)
  })

  describe('with tokens on several Safes and networks', () => {
    beforeEach(() => {
      givenSpaceSafes(
        { address: treasury, chainId: '1', name: 'Treasury' },
        { address: treasury, chainId: '100', name: 'Treasury' },
        { address: ops, chainId: '1', name: 'Operations' },
      )
      givenAssets({
        [`1:${treasury}`]: loaded(token('ETH', '3000'), token('USDC', '1')),
        [`100:${treasury}`]: loaded(token('ETH', '2000')),
        [`1:${ops}`]: loaded(token('ETH', '1000')),
      })
    })

    it('shows each token once, summed across Safes and networks, with the networks holding it', () => {
      render(<SpaceAssets />)

      const rows = screen.getAllByTestId('space-assets-row')
      expect(rows).toHaveLength(2)
      expect(within(rows[0]).getByText('3 ETH')).toBeInTheDocument()
      expect(within(rows[0]).getByText('$ 6,000')).toBeInTheDocument()
      expect(within(rows[0]).getByText('2 networks')).toBeInTheDocument()
      expect(within(rows[1]).getByText('Ethereum')).toBeInTheDocument()
    })

    it('shows the value with its decimals and the 24h change under it, as on the Safe Assets page', () => {
      givenAssets({
        [`1:${treasury}`]: loaded(withChange(token('ETH', '3000.5'), '10'), token('USDC', '1')),
        [`100:${treasury}`]: loaded(token('ETH', '2000')),
        [`1:${ops}`]: loaded(withChange(token('ETH', '1000'), '-10')),
      })

      render(<SpaceAssets />)

      const [eth] = screen.getAllByTestId('space-assets-row')
      expect(within(eth).getByText('.50')).toBeInTheDocument()
      expect(within(eth).getByText(formatPercentage(0.05))).toBeInTheDocument()
    })

    it('shows the weight of each token in the tokens held, and the columns in order', () => {
      render(<SpaceAssets />)

      const [eth, usdc] = screen.getAllByTestId('space-assets-row')
      expect(within(eth).getByText(formatPercentage(6000 / 6001))).toBeInTheDocument()
      expect(within(usdc).getByText(formatPercentage(1 / 6001))).toBeInTheDocument()
      expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
        'Asset',
        'Network',
        'Price',
        'Balance',
        'Weight',
        'Value',
      ])
    })

    it('opens a token on the Safes holding it, highest balance first, with their share and value', async () => {
      const { user } = renderWithUserEvent(<SpaceAssets />)

      await user.click(screen.getByRole('button', { name: /ETH token/, expanded: false }))

      expect(screen.getByRole('button', { name: /ETH token/ })).toHaveAttribute('aria-expanded', 'true')
      expect(holderRows()).toHaveLength(2)
      const [first, second] = holderRows()
      expect(first).toHaveTextContent('Treasury')
      expect(first).toHaveTextContent(shortenAddress(treasury))
      expect(first).toHaveTextContent('2 ETH')
      expect(first).toHaveTextContent(formatPercentage(2 / 3))
      expect(first).toHaveTextContent('$ 5,000')
      expect(second).toHaveTextContent(shortenAddress(ops))
      expect(second).toHaveTextContent('1 ETH')
      expect(second).toHaveTextContent(formatPercentage(1 / 3))
    })

    it('lists each network of a Safe holding a token on several', async () => {
      const { user } = renderWithUserEvent(<SpaceAssets />)

      await user.click(screen.getByRole('button', { name: /ETH token/ }))

      const networks = screen.getAllByTestId('space-assets-holder-network')
      expect(networks).toHaveLength(2)
      expect(networks[0]).toHaveTextContent('Ethereum')
      expect(networks[0]).toHaveTextContent('$ 3,000')
      expect(networks[1]).toHaveTextContent('Gnosis Chain')
      expect(networks[1]).toHaveTextContent('$ 2,000')
    })

    it('links each Safe name to its page on one of its networks', async () => {
      const { user } = renderWithUserEvent(<SpaceAssets />)

      await user.click(screen.getByRole('button', { name: /ETH token/ }))

      expect(screen.getByRole('link', { name: 'Treasury' })).toHaveAttribute(
        'href',
        expect.stringContaining(`safe=${ETHEREUM.shortName}:${treasury}`),
      )
    })

    it('opens a Safe on a click anywhere on its row, as on the Safe accounts page', async () => {
      const push = jest.fn()
      const { user } = renderWithUserEvent(<SpaceAssets />, { routerProps: { push } })

      await user.click(screen.getByRole('button', { name: /ETH token/ }))
      await user.click(within(holderRows()[0]).getByText('2 ETH'))

      expect(push).toHaveBeenCalledWith(expect.stringContaining(`safe=${ETHEREUM.shortName}:${treasury}`))
    })

    it('opens a Safe once when its name link is clicked', async () => {
      const push = jest.fn()
      const { user } = renderWithUserEvent(<SpaceAssets />, { routerProps: { push } })

      await user.click(screen.getByRole('button', { name: /ETH token/ }))
      await user.click(screen.getByRole('link', { name: 'Treasury' }))

      expect(push).toHaveBeenCalledTimes(1)
    })

    it('closes an open token when its row is clicked again', async () => {
      const { user } = renderWithUserEvent(<SpaceAssets />)

      await user.click(screen.getByRole('button', { name: /ETH token/ }))
      await user.click(screen.getAllByTestId('space-assets-row')[0])

      expect(screen.getByRole('button', { name: /ETH token/ })).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByTestId('space-assets-holder')).not.toBeInTheDocument()
    })

    it('opens and closes a token from the keyboard', async () => {
      const { user } = renderWithUserEvent(<SpaceAssets />)

      screen.getByRole('button', { name: /ETH token/ }).focus()
      await user.keyboard('{Enter}')
      const opened = holderRows().length
      await user.keyboard(' ')

      expect(opened).toBe(2)
      expect(screen.queryByTestId('space-assets-holder')).not.toBeInTheDocument()
    })

    it('narrows a token to the Safe whose name is searched, and opens it', async () => {
      const { user } = renderWithUserEvent(<SpaceAssets />)

      await user.type(screen.getByRole('searchbox', { name: 'Search assets' }), 'operations')

      expect(await screen.findAllByTestId('space-assets-holder')).toHaveLength(1)
      expect(screen.getAllByTestId('space-assets-row')).toHaveLength(1)
      expect(holderRows()).toHaveLength(1)
      expect(holderRows()[0]).toHaveTextContent('Operations')
    })

    it('opens a row again on a new search after it was closed by hand', async () => {
      const { user } = renderWithUserEvent(<SpaceAssets />)
      const search = screen.getByRole('searchbox', { name: 'Search assets' })

      await user.type(search, 'treasury')
      await user.click(await screen.findByRole('button', { name: /ETH token/, expanded: true }))
      await user.clear(search)
      await user.type(search, 'operations')

      expect(await screen.findByRole('button', { name: /ETH token/, expanded: true })).toBeInTheDocument()
      expect(holderRows()[0]).toHaveTextContent('Operations')
    })

    it('narrows the tokens to the network whose name is searched, and opens them', async () => {
      const { user } = renderWithUserEvent(<SpaceAssets />)

      await user.type(screen.getByRole('searchbox', { name: 'Search assets' }), 'gnosis chain')

      expect(await screen.findAllByTestId('space-assets-holder')).toHaveLength(1)
      expect(screen.getAllByTestId('space-assets-row')).toHaveLength(1)
      expect(screen.getByRole('button', { name: /ETH token/ })).toHaveAttribute('aria-expanded', 'true')
      expect(holderRows()[0]).toHaveTextContent('Treasury')
      expect(holderRows()[0]).toHaveTextContent('Gnosis Chain')
      expect(totals().getAllByText('$ 2,000.00')).toHaveLength(2)
    })

    it('shows a Safe without a name by its short address', async () => {
      givenSpaceSafes(
        { address: treasury, chainId: '1', name: 'Treasury' },
        { address: treasury, chainId: '100', name: 'Treasury' },
        { address: ops, chainId: '1' },
      )
      const { user } = renderWithUserEvent(<SpaceAssets />)

      await user.click(screen.getByRole('button', { name: /ETH token/ }))

      const name = within(holderRows()[1]).getByTestId('space-assets-holder-link')
      expect(name.textContent).toBe(shortenAddress(ops))
    })

    it('shows the totals as loading until the Workspace currency is known', () => {
      mockUseCurrency.mockReturnValue(undefined)

      render(<SpaceAssets />)

      expect(totals().queryByText(/\$/)).not.toBeInTheDocument()
      expect(screen.getByTestId('space-assets-totals').querySelectorAll('[data-slot="skeleton"]')).toHaveLength(3)
    })

    it('narrows the tokens to the Safe whose address is searched, and opens them', async () => {
      const { user } = renderWithUserEvent(<SpaceAssets />)

      await user.type(screen.getByRole('searchbox', { name: 'Search assets' }), treasury.slice(2, 14))

      expect(await screen.findAllByTestId('space-assets-holder')).toHaveLength(2)
      expect(screen.getAllByTestId('space-assets-row')).toHaveLength(2)
    })

    it('keeps a token whose name matches the search closed', async () => {
      const { user } = renderWithUserEvent(<SpaceAssets />)

      await user.type(screen.getByRole('searchbox', { name: 'Search assets' }), 'usdc')
      await totals().findAllByText('$ 1.00')

      expect(screen.getByRole('button', { name: /USDC token/ })).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByTestId('space-assets-holder')).not.toBeInTheDocument()
    })

    it('shows the totals above the search and filters, and no Group by', () => {
      render(<SpaceAssets />)

      const totalsCard = screen.getByTestId('space-assets-totals')
      const search = screen.getByRole('searchbox', { name: 'Search assets' })
      expect(totalsCard.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(screen.queryByRole('button', { name: /^Group by/ })).not.toBeInTheDocument()
    })

    it('sums every holding in the totals', () => {
      render(<SpaceAssets />)

      expect(totals().getAllByText('$ 6,001.00')).toHaveLength(2)
    })

    it('narrows the assets and the totals to the search', async () => {
      const { user } = renderWithUserEvent(<SpaceAssets />)

      await user.type(screen.getByRole('searchbox', { name: 'Search assets' }), 'usdc')

      expect(await totals().findAllByText('$ 1.00')).toHaveLength(2)
      expect(screen.getAllByTestId('space-assets-row')).toHaveLength(1)
    })

    it('keeps only the holdings of the Safe chosen in Filter, narrows the totals and names the Safe in a chip', async () => {
      render(<SpaceAssets />)

      await chooseFilter('Safe account', 'Operations')

      expect(await totals().findAllByText('$ 1,000.00')).toHaveLength(2)
      expect(screen.getAllByTestId('space-assets-row')).toHaveLength(1)
      expect(screen.getByTestId('space-assets-row')).toHaveTextContent('1 ETH')
      expect(screen.getByText('Safe:').parentElement).toHaveTextContent('Operations')
    })

    it('keeps only the holdings on the network chosen in Filter', async () => {
      render(<SpaceAssets />)

      await chooseFilter('Network', 'Gnosis Chain')

      expect(await totals().findAllByText('$ 2,000.00')).toHaveLength(2)
      expect(screen.getAllByTestId('space-assets-row')).toHaveLength(1)
      expect(screen.getByTestId('space-assets-row')).toHaveTextContent('1 ETH')
      expect(screen.getByTestId('space-assets-row')).toHaveTextContent('Gnosis Chain')
      expect(screen.getByText('Network:').parentElement).toHaveTextContent('Gnosis Chain')
    })

    it('brings every holding back when the filter chip is removed', async () => {
      const { user } = renderWithUserEvent(<SpaceAssets />)
      await chooseFilter('Network', 'Gnosis Chain')
      await totals().findAllByText('$ 2,000.00')

      await user.click(screen.getByRole('button', { name: 'Remove' }))

      expect(await totals().findAllByText('$ 6,001.00')).toHaveLength(2)
      expect(screen.getAllByTestId('space-assets-row')).toHaveLength(2)
      expect(screen.queryByText('Network:')).not.toBeInTheDocument()
    })

    it('clears both the search and the filters from "Clear search and filters"', async () => {
      const { user } = renderWithUserEvent(<SpaceAssets />)
      await chooseFilter('Network', 'Gnosis Chain')
      await user.type(screen.getByRole('searchbox', { name: 'Search assets' }), 'usdc')

      await user.click(await screen.findByRole('button', { name: 'Clear search and filters' }))

      expect(await totals().findAllByText('$ 6,001.00')).toHaveLength(2)
      expect(screen.getAllByTestId('space-assets-row')).toHaveLength(2)
      expect(screen.getByRole('searchbox', { name: 'Search assets' })).toHaveValue('')
      expect(screen.queryByText('Network:')).not.toBeInTheDocument()
    })

    it('offers to clear a search that matches nothing', async () => {
      const { user } = renderWithUserEvent(<SpaceAssets />)

      await user.type(screen.getByRole('searchbox', { name: 'Search assets' }), 'dai')
      await user.click(await screen.findByRole('button', { name: 'Clear search and filters' }))

      expect(screen.getAllByTestId('space-assets-row')).toHaveLength(2)
    })
  })

  it('shows the tokens in the Tokens tab and the positions in the Positions tab', async () => {
    givenSpaceSafes({ address: treasury, chainId: '1' })
    givenAssets({
      [`1:${treasury}`]: {
        ...loaded(token('ETH', '10')),
        protocols: [
          {
            protocol: 'staking',
            protocol_metadata: { name: 'Staking', icon: { url: null } },
            fiatTotal: '20',
            items: [
              {
                name: 'Staked',
                items: [
                  {
                    balance: '1000000',
                    fiatBalance: '20',
                    fiatConversion: '1',
                    fiatBalance24hChange: null,
                    position_type: 'staked',
                    tokenInfo: {
                      address: faker.finance.ethereumAddress(),
                      decimals: 6,
                      logoUri: '',
                      name: 'ETH token',
                      symbol: 'ETH',
                      type: 'ERC20',
                    },
                  },
                ],
              },
            ],
          },
        ],
      },
    })

    const { user } = renderWithUserEvent(<SpaceAssets />)
    const assetsRows = screen.getAllByTestId('space-assets-row').map((row) => row.textContent)
    await user.click(screen.getByRole('tab', { name: 'Positions' }))

    expect(assetsRows).toEqual([expect.stringContaining('ETH token')])
    expect(screen.getAllByTestId('space-assets-row')).toHaveLength(1)
    expect(screen.getByRole('tab', { name: 'Tokens' })).toBeInTheDocument()
    expect(screen.getByText('ETH · Staking · Staking · 1 Safe')).toBeInTheDocument()
  })

  it('weighs a debt as a negative share of what is held, the other positions adding up to 100%', async () => {
    const position = (name: string, fiatBalance: string, positionType: 'deposit' | 'loan') => ({
      balance: '1000000',
      fiatBalance,
      fiatConversion: '1',
      fiatBalance24hChange: null,
      position_type: positionType,
      tokenInfo: {
        address: faker.finance.ethereumAddress(),
        decimals: 6,
        logoUri: '',
        name,
        symbol: name,
        type: 'ERC20' as const,
      },
    })
    givenSpaceSafes({ address: treasury, chainId: '1' })
    givenAssets({
      [`1:${treasury}`]: {
        ...loaded(),
        protocols: [
          {
            protocol: 'lending',
            protocol_metadata: { name: 'Lending', icon: { url: null } },
            fiatTotal: '800',
            items: [{ name: 'Lending', items: [position('USDC', '1000', 'deposit'), position('GHO', '-200', 'loan')] }],
          },
        ],
      },
    })

    const { user } = renderWithUserEvent(<SpaceAssets />)
    await user.click(screen.getByRole('tab', { name: 'Positions' }))

    const [deposit, loan] = screen.getAllByTestId('space-assets-row')
    expect(within(deposit).getByText(formatPercentage(1))).toBeInTheDocument()
    expect(within(loan).getByText(`-${formatPercentage(0.2)}`)).toBeInTheDocument()
  })

  it('shows a debt too small to round to a share as 0%, without a minus', async () => {
    givenSpaceSafes({ address: treasury, chainId: '1' })
    givenAssets({
      [`1:${treasury}`]: {
        ...loaded(),
        protocols: [
          {
            protocol: 'lending',
            protocol_metadata: { name: 'Lending', icon: { url: null } },
            fiatTotal: '1000000',
            items: [
              {
                name: 'Lending',
                items: [
                  {
                    balance: '1000000',
                    fiatBalance: '1000000',
                    fiatConversion: '1',
                    fiatBalance24hChange: null,
                    position_type: 'deposit',
                    tokenInfo: {
                      address: faker.finance.ethereumAddress(),
                      decimals: 6,
                      logoUri: '',
                      name: 'USDC',
                      symbol: 'USDC',
                      type: 'ERC20',
                    },
                  },
                  {
                    balance: '10000',
                    fiatBalance: '-0.01',
                    fiatConversion: '1',
                    fiatBalance24hChange: null,
                    position_type: 'loan',
                    tokenInfo: {
                      address: faker.finance.ethereumAddress(),
                      decimals: 6,
                      logoUri: '',
                      name: 'GHO',
                      symbol: 'GHO',
                      type: 'ERC20',
                    },
                  },
                ],
              },
            ],
          },
        ],
      },
    })

    const { user } = renderWithUserEvent(<SpaceAssets />)
    await user.click(screen.getByRole('tab', { name: 'Positions' }))

    const [, loan] = screen.getAllByTestId('space-assets-row')
    expect(within(loan).getByText(formatPercentage(0))).toBeInTheDocument()
  })

  it('leaves a failed network out of the totals and reloads it from the alert', async () => {
    const refetch = jest.fn()
    givenSpaceSafes({ address: treasury, chainId: '1' }, { address: treasury, chainId: '100' })
    givenAssets({ [`1:${treasury}`]: loaded(token('ETH', '10')), [`100:${treasury}`]: failed(refetch) })

    const { user } = renderWithUserEvent(<SpaceAssets />)
    await user.click(screen.getByTestId('unavailable-safes-alert'))
    await user.click(screen.getByRole('button', { name: 'Reload' }))

    expect(totals().getAllByText('$ 10.00')).toHaveLength(2)
    expect(totals().getByText(/couldn.t be loaded/)).toBeInTheDocument()
    expect(refetch).toHaveBeenCalled()
  })

  it('marks the totals as partial when a network loaded its tokens but not its positions', () => {
    givenSpaceSafes({ address: treasury, chainId: '1' })
    givenAssets({ [`1:${treasury}`]: { ...loaded(token('ETH', '10')), positionsError: new Error('Unreachable') } })

    render(<SpaceAssets />)

    expect(totals().getByText(/couldn.t be loaded/)).toBeInTheDocument()
    expect(screen.getByTestId('unavailable-safes-alert')).toBeInTheDocument()
  })

  it('keeps the reload alert when a search matches nothing while a network failed', async () => {
    givenSpaceSafes({ address: treasury, chainId: '1' }, { address: treasury, chainId: '100' })
    givenAssets({ [`1:${treasury}`]: loaded(token('ETH', '10')), [`100:${treasury}`]: failed() })

    const { user } = renderWithUserEvent(<SpaceAssets />)
    await user.type(screen.getByRole('searchbox', { name: 'Search assets' }), 'dai')

    expect(await screen.findByText('No tokens')).toBeInTheDocument()
    expect(screen.getByTestId('unavailable-safes-alert')).toBeInTheDocument()
  })

  it('shows the native token of a testnet in its own row, apart from the mainnet one', () => {
    const sepolia = chainBuilder().with({ chainId: '11155111', chainName: 'Sepolia', isTestnet: true }).build()
    mockUseChains.mockReturnValue({ configs: [ETHEREUM, sepolia], loading: false })
    mockUseChain.mockImplementation((chainId: string) => (chainId === sepolia.chainId ? sepolia : ETHEREUM))
    const native = (fiatBalance: string) => {
      const balance = token('ETH', fiatBalance)
      return { ...balance, tokenInfo: { ...balance.tokenInfo, type: 'NATIVE_TOKEN' as const } }
    }
    givenSpaceSafes({ address: treasury, chainId: '1' }, { address: treasury, chainId: sepolia.chainId })
    givenAssets({ [`1:${treasury}`]: loaded(native('10')), [`${sepolia.chainId}:${treasury}`]: loaded(native('5')) })

    render(<SpaceAssets />)

    const rows = screen.getAllByTestId('space-assets-row')
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText('Ethereum')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Sepolia')).toBeInTheDocument()
  })

  it('shows a CoinGecko thumbnail logo at the larger size, as on the Safe Assets page', () => {
    const eth = token('ETH', '10')
    const logoUri = 'https://coin-images.coingecko.com/coins/images/279/thumb/ethereum.png'
    givenSpaceSafes({ address: treasury, chainId: '1' })
    givenAssets({ [`1:${treasury}`]: loaded({ ...eth, tokenInfo: { ...eth.tokenInfo, logoUri } }) })

    render(<SpaceAssets />)

    expect(screen.getByTestId('space-assets-row').querySelector('img')).toHaveAttribute(
      'src',
      'https://coin-images.coingecko.com/coins/images/279/small/ethereum.png',
    )
  })

  it('lists the Safe and the network that failed in the alert', async () => {
    givenSpaceSafes({ address: treasury, chainId: '1' }, { address: treasury, chainId: '100' })
    givenAssets({ [`1:${treasury}`]: loaded(token('ETH', '10')), [`100:${treasury}`]: failed() })

    const { user } = renderWithUserEvent(<SpaceAssets />)
    await user.click(screen.getByTestId('unavailable-safes-alert'))

    const listed = within(unavailableSafes()).getAllByRole('listitem')
    expect(listed).toHaveLength(1)
    expect(listed[0]).toHaveTextContent(shortenAddress(treasury))
    expect(listed[0]).toHaveTextContent('on Gnosis Chain')
  })

  it('reloads a Safe whose positions failed from the alert', async () => {
    const refetch = jest.fn()
    givenSpaceSafes({ address: treasury, chainId: '1' })
    givenAssets({
      [`1:${treasury}`]: { ...loaded(token('ETH', '10')), positionsError: new Error('Unreachable'), refetch },
    })

    const { user } = renderWithUserEvent(<SpaceAssets />)
    await user.click(screen.getByTestId('unavailable-safes-alert'))
    await user.click(screen.getByRole('button', { name: 'Reload' }))

    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('lists a Safe whose positions failed in the alert and notes it under the totals', async () => {
    givenSpaceSafes({ address: treasury, chainId: '1' }, { address: ops, chainId: '1' })
    givenAssets({
      [`1:${treasury}`]: loaded(token('ETH', '10')),
      [`1:${ops}`]: {
        ...loaded(token('USDC', '5')),
        protocols: undefined,
        positionsError: new Error('Portfolio unreachable'),
      },
    })

    const { user } = renderWithUserEvent(<SpaceAssets />)
    await user.click(screen.getByTestId('unavailable-safes-alert'))
    const listed = within(unavailableSafes()).getAllByRole('listitem')

    expect(listed).toHaveLength(1)
    expect(listed[0]).toHaveTextContent(shortenAddress(ops))
    expect(totals().getByText(/couldn.t be loaded/)).toBeInTheDocument()
  })

  it('leaves a Safe that is loading or not deployed out of the alert', async () => {
    const loading = faker.finance.ethereumAddress()
    const undeployed = faker.finance.ethereumAddress()
    givenSpaceSafes(
      { address: treasury, chainId: '1' },
      { address: loading, chainId: '1' },
      { address: undeployed, chainId: '1' },
    )
    givenAssets({
      [`1:${treasury}`]: failed(),
      [`1:${loading}`]: { ...failed(), error: undefined, isLoading: true, isFetching: true },
      [`1:${undeployed}`]: { ...failed(), error: undefined, isDeployed: false },
    })

    const { user } = renderWithUserEvent(<SpaceAssets />)
    await user.click(await screen.findByTestId('unavailable-safes-alert'))

    const listed = within(unavailableSafes()).getAllByRole('listitem')
    expect(listed).toHaveLength(1)
    expect(listed[0]).toHaveTextContent(shortenAddress(treasury))
  })

  it('keeps Reload busy while a failed Safe loads again', async () => {
    givenSpaceSafes({ address: treasury, chainId: '1' })
    givenAssets({ [`1:${treasury}`]: { ...failed(), isFetching: true } })

    const { user } = renderWithUserEvent(<SpaceAssets />)
    await user.click(screen.getByTestId('unavailable-safes-alert'))

    expect(screen.getByRole('button', { name: 'Reload' })).toBeDisabled()
  })

  it('lists a network missing from the chain configs in the alert', () => {
    givenSpaceSafes({ address: treasury, chainId: '1' }, { address: treasury, chainId: '100' })
    givenAssets({
      [`1:${treasury}`]: loaded(token('ETH', '10')),
      [`100:${treasury}`]: {
        isDeployed: true,
        isUnsupported: true,
        isLoading: false,
        isFetching: false,
        refetch: jest.fn(),
      },
    })

    render(<SpaceAssets />)

    expect(screen.getByTestId('unavailable-safes-alert')).toHaveTextContent('1 Safe account not loaded')
  })
})
