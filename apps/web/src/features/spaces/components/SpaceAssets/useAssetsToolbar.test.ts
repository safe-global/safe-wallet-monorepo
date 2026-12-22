import { faker } from '@faker-js/faker'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { act, renderHook } from '@/tests/test-utils'
import { chainBuilder } from '@/tests/builders/chains'
import { initialState as initialSettings, TOKEN_LISTS } from '@/store/settingsSlice'
import { getStoreInstance } from '@/store'
import { ASSETS_EVENTS } from '@/services/analytics/events/assets'
import { useAssetsToolbar } from './useAssetsToolbar'

jest.mock('@/hooks/useAllAddressBooks', () => ({ useSafeNameResolver: jest.fn() }))
jest.mock('@/hooks/useChains', () => ({ __esModule: true, default: jest.fn() }))
jest.mock('@/services/analytics', () => ({
  ...jest.requireActual('@/services/analytics'),
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}))

const mockTrackEvent = jest.fn()

const mockUseSafeNameResolver = jest.requireMock('@/hooks/useAllAddressBooks').useSafeNameResolver as jest.Mock
const mockUseChains = jest.requireMock('@/hooks/useChains').default as jest.Mock

const NO_FILTERS = { safes: [], chainIds: [] }

const SPAM_FILTER = [FEATURES.PORTFOLIO_ENDPOINT, FEATURES.DEFAULT_TOKENLIST]

const givenChains = (...featuresPerChain: FEATURES[][]) =>
  mockUseChains.mockReturnValue({
    configs: featuresPerChain.map((features, index) =>
      chainBuilder()
        .with({ chainId: String(index + 1), features })
        .build(),
    ),
  })

const renderToolbar = (tokenList?: TOKEN_LISTS, chainIds = ['1'], spaceId = faker.string.uuid()) =>
  renderHook(() => useAssetsToolbar([{ address: faker.finance.ethereumAddress(), chainIds }], NO_FILTERS, jest.fn()), {
    initialReduxState: { settings: { ...initialSettings, tokenList } } as never,
    routerProps: { query: { spaceId } },
  })

beforeEach(() => {
  mockTrackEvent.mockClear()
  mockUseSafeNameResolver.mockReturnValue(() => '')
  mockUseChains.mockReturnValue({ configs: [] })
})

describe('useAssetsToolbar', () => {
  it('names a chosen Safe in its chip from the Workspace address book of its network', () => {
    const address = faker.finance.ethereumAddress()
    mockUseSafeNameResolver.mockReturnValue((_: string, chainId?: string) => (chainId === '1' ? 'Treasury' : ''))

    const { result } = renderHook(() =>
      useAssetsToolbar([{ address, chainIds: ['1'] }], { safes: [address], chainIds: [] }, jest.fn()),
    )

    expect(result.current.chips.safes).toEqual([{ safeAddress: address, name: 'Treasury' }])
  })

  it('names a Safe by its Workspace name over its address book name, in the options and the chip', () => {
    const address = faker.finance.ethereumAddress()
    mockUseSafeNameResolver.mockReturnValue(
      (_: string, _chainId?: string, preferredName?: string) => preferredName || 'Address book name',
    )

    const { result } = renderHook(() =>
      useAssetsToolbar([{ address, chainIds: ['1'], name: 'Treasury' }], { safes: [address], chainIds: [] }, jest.fn()),
    )

    expect(result.current.safe.options.map(({ name }) => name)).toEqual(['Treasury'])
    expect(result.current.chips.safes).toEqual([{ safeAddress: address, name: 'Treasury' }])
  })
})

describe('useAssetsToolbar spam filter', () => {
  it('leaves spam tokens out by default, as the Safe Assets page does', () => {
    givenChains(SPAM_FILTER)

    const { result } = renderToolbar(TOKEN_LISTS.TRUSTED)

    expect(result.current.tokens?.allTokens?.showAll).toBe(false)
  })

  it('leaves spam tokens out when no token list was ever chosen, as the balance requests do', () => {
    givenChains(SPAM_FILTER)

    const { result } = renderToolbar(undefined)

    expect(result.current.tokens?.allTokens?.showAll).toBe(false)
  })

  it('saves "all tokens" for every Safe page once the switch is turned on', () => {
    givenChains(SPAM_FILTER)
    const { result } = renderToolbar(TOKEN_LISTS.TRUSTED)

    act(() => result.current.tokens?.allTokens?.onToggleShowAll(true))

    expect(getStoreInstance().getState().settings.tokenList).toBe(TOKEN_LISTS.ALL)
    expect(result.current.tokens?.allTokens?.showAll).toBe(true)
  })

  it('saves the default tokens once the switch is turned off', () => {
    givenChains(SPAM_FILTER)
    const { result } = renderToolbar(TOKEN_LISTS.ALL)

    act(() => result.current.tokens?.allTokens?.onToggleShowAll(false))

    expect(getStoreInstance().getState().settings.tokenList).toBe(TOKEN_LISTS.TRUSTED)
  })

  it('tracks each click on the switch as a Workspace one, with the GA action named after the state left', () => {
    const spaceId = faker.string.uuid()
    givenChains(SPAM_FILTER)
    const { result } = renderToolbar(TOKEN_LISTS.TRUSTED, ['1'], spaceId)

    act(() => result.current.tokens?.allTokens?.onToggleShowAll(true))
    act(() => result.current.tokens?.allTokens?.onToggleShowAll(false))

    const workspaceParams = { Location: 'workspace', workspace_id: spaceId }
    expect(mockTrackEvent.mock.calls).toEqual([
      [
        { ...ASSETS_EVENTS.SHOW_DEFAULT_TOKENS, label: 'workspace_assets' },
        { ...workspaceParams, 'Show All Tokens': true },
      ],
      [
        { ...ASSETS_EVENTS.SHOW_ALL_TOKENS, label: 'workspace_assets' },
        { ...workspaceParams, 'Show All Tokens': false },
      ],
    ])
  })

  it('shows the switch when only some networks of the Workspace can leave spam tokens out', () => {
    givenChains([], SPAM_FILTER)

    const { result } = renderToolbar(TOKEN_LISTS.TRUSTED, ['1', '2'])

    expect(result.current.tokens?.allTokens).toBeDefined()
  })

  it('has no "Show all tokens" when no network has a default token list', () => {
    givenChains([FEATURES.PORTFOLIO_ENDPOINT])

    expect(renderToolbar(TOKEN_LISTS.TRUSTED).result.current.tokens?.allTokens).toBeUndefined()
  })

  it('has no "Show all tokens" when no network reads the portfolio, which is where spam is left out', () => {
    givenChains([FEATURES.DEFAULT_TOKENLIST])

    expect(renderToolbar(TOKEN_LISTS.TRUSTED).result.current.tokens?.allTokens).toBeUndefined()
  })
})

describe('useAssetsToolbar small balances', () => {
  it('hides small balances by default, as the Safe Assets page does', () => {
    expect(renderToolbar(TOKEN_LISTS.TRUSTED).result.current.tokens?.hideDust).toBe(true)
  })

  it('saves "show small balances" for every Safe page once the option is turned off', () => {
    const { result } = renderToolbar(TOKEN_LISTS.TRUSTED)

    act(() => result.current.tokens?.onToggleHideDust(false))

    expect(getStoreInstance().getState().settings.hideDust).toBe(false)
    expect(result.current.tokens?.hideDust).toBe(false)
  })

  it('offers to hide small balances on networks without a default token list too', () => {
    givenChains([])

    expect(renderToolbar(TOKEN_LISTS.TRUSTED).result.current.tokens?.dustThreshold).toBe(0.01)
  })
})
