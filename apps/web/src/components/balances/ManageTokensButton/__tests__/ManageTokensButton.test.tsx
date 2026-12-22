import { render, renderWithUserEvent, screen, fireEvent, waitFor } from '@/tests/test-utils'
import ManageTokensButton from '../index'
import * as analytics from '@/services/analytics'
import * as analyticsAssets from '@/services/analytics/events/assets'
import * as store from '@/store'
import * as useChains from '@/hooks/useChains'
import * as useChainId from '@/hooks/useChainId'
import * as useSafeInfoHook from '@/hooks/useSafeInfo'
import { TOKEN_LISTS } from '@/store/settingsSlice'
import { FEATURES } from '@safe-global/utils/utils/chains'

jest.mock('@/services/analytics/events/assets', () => ({
  ...jest.requireActual('@/services/analytics/events/assets'),
  ASSETS_EVENTS: {
    OPEN_TOKEN_LIST_MENU: { action: 'Open token list menu', category: 'assets' },
    SHOW_ALL_TOKENS: { action: 'Show all tokens', category: 'assets' },
    SHOW_DEFAULT_TOKENS: { action: 'Show default tokens', category: 'assets' },
    SHOW_HIDDEN_ASSETS: { action: 'Show hidden assets', category: 'assets' },
  },
}))
jest.mock('@/services/analytics', () => ({
  ...(
    jest.requireActual('@safe-global/test/mocks/analytics') as { createAnalyticsMock: () => object }
  ).createAnalyticsMock(),
}))

describe('ManageTokensButton', () => {
  const mockDispatch = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()

    jest.spyOn(useChainId, 'default').mockReturnValue('1')
    jest.spyOn(store, 'useAppDispatch').mockReturnValue(mockDispatch)
    jest.spyOn(useSafeInfoHook, 'default').mockReturnValue({
      safe: { deployed: true, chainId: '1' } as any,
      safeAddress: '0x1234567890123456789012345678901234567890',
      safeLoaded: true,
      safeLoading: false,
      safeError: undefined,
    })
    jest.spyOn(store, 'useAppSelector').mockImplementation((selector) =>
      selector({
        settings: {
          tokenList: TOKEN_LISTS.TRUSTED,
          hideDust: true,
          hiddenTokens: {},
        },
        chains: {
          data: [{ chainId: '1', features: [FEATURES.DEFAULT_TOKENLIST] }],
        },
        safeInfo: {
          data: { chainId: '1' },
          loading: false,
          loaded: true,
        },
      } as any),
    )

    jest.spyOn(useChains, 'useHasFeature').mockImplementation((feature) => {
      if (feature === FEATURES.DEFAULT_TOKENLIST) {
        return true
      }
      if (feature === FEATURES.PORTFOLIO_ENDPOINT) {
        return false
      }
      return false
    })
  })

  it('should render the button with correct text', () => {
    render(<ManageTokensButton />)

    expect(screen.getByTestId('manage-tokens-button')).toBeInTheDocument()
    expect(screen.getByText('Manage tokens')).toBeInTheDocument()
  })

  it('should open menu on click', async () => {
    render(<ManageTokensButton />)

    const button = screen.getByTestId('manage-tokens-button')
    fireEvent.click(button)

    await waitFor(() => {
      expect(screen.getByText('Show all tokens')).toBeInTheDocument()
    })
  })

  it('should track analytics event on click', async () => {
    render(<ManageTokensButton />)

    const button = screen.getByTestId('manage-tokens-button')
    fireEvent.click(button)

    expect(analytics.trackEvent).toHaveBeenCalledWith(analyticsAssets.ASSETS_EVENTS.OPEN_TOKEN_LIST_MENU)
  })

  it('should show "Hide tokens" option in menu', async () => {
    render(<ManageTokensButton />)

    fireEvent.click(screen.getByTestId('manage-tokens-button'))

    await waitFor(() => {
      expect(screen.getByText('Hide tokens')).toBeInTheDocument()
    })
  })

  it('should call onHideTokens callback when Hide tokens is clicked', async () => {
    const onHideTokens = jest.fn()
    render(<ManageTokensButton onHideTokens={onHideTokens} />)

    fireEvent.click(screen.getByTestId('manage-tokens-button'))

    await waitFor(() => {
      expect(screen.getByText('Hide tokens')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('Hide tokens'))

    expect(onHideTokens).toHaveBeenCalled()
  })

  it('should show hidden tokens count when tokens are hidden', async () => {
    jest.spyOn(store, 'useAppSelector').mockImplementation((selector) =>
      selector({
        settings: {
          tokenList: TOKEN_LISTS.TRUSTED,
          hideDust: true,
          hiddenTokens: { '1': ['0x123', '0x456', '0x789'] },
        },
        chains: {
          data: [{ chainId: '1', features: [FEATURES.DEFAULT_TOKENLIST] }],
        },
        safeInfo: {
          data: { chainId: '1' },
          loading: false,
          loaded: true,
        },
      } as any),
    )

    render(<ManageTokensButton />)
    fireEvent.click(screen.getByTestId('manage-tokens-button'))

    await waitFor(() => {
      expect(screen.getByText('Hide tokens (3)')).toBeInTheDocument()
    })
  })

  it('should always show "Hide small balances" option', async () => {
    render(<ManageTokensButton />)
    fireEvent.click(screen.getByTestId('manage-tokens-button'))

    await waitFor(() => {
      expect(screen.getByText('Hide small balances')).toBeInTheDocument()
    })
  })

  it('should dispatch setTokenList when toggling show all tokens', async () => {
    render(<ManageTokensButton />)
    fireEvent.click(screen.getByTestId('manage-tokens-button'))

    await waitFor(() => {
      expect(screen.getByText('Show all tokens')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('Show all tokens'))

    expect(mockDispatch).toHaveBeenCalled()
  })

  it.each([
    ['the switch', 'show-all-tokens-switch'],
    ['the row', 'show-all-tokens-menu-item'],
  ])('tracks a click on %s once, as a Safe one', async (_, testId) => {
    const { user } = renderWithUserEvent(<ManageTokensButton />)
    await user.click(screen.getByTestId('manage-tokens-button'))
    jest.mocked(analytics.trackEvent).mockClear()

    await user.click(await screen.findByTestId(testId))

    expect(jest.mocked(analytics.trackEvent).mock.calls).toEqual([
      [
        { ...analyticsAssets.ASSETS_EVENTS.SHOW_DEFAULT_TOKENS, label: 'safe_assets' },
        { Location: 'safe', 'Show All Tokens': true },
      ],
    ])
  })

  it.each(['show-all-tokens-switch', 'hide-small-balances-switch'])(
    'changes the setting once for a click on %s',
    async (testId) => {
      const { user } = renderWithUserEvent(<ManageTokensButton />)
      await user.click(screen.getByTestId('manage-tokens-button'))

      await user.click(await screen.findByTestId(testId))

      expect(mockDispatch).toHaveBeenCalledTimes(1)
    },
  )

  it('does not track the "Hide small balances" switch', async () => {
    const { user } = renderWithUserEvent(<ManageTokensButton />)
    await user.click(screen.getByTestId('manage-tokens-button'))
    jest.mocked(analytics.trackEvent).mockClear()

    await user.click(await screen.findByTestId('hide-small-balances-switch'))

    expect(analytics.trackEvent).not.toHaveBeenCalled()
  })
})
