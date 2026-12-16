import Topbar, {
  SAFE_BAR_CONTEXT_HEIGHT,
  SAFE_BAR_CONTEXT_WRAP,
  SEARCH_CONTEXT_HEIGHT,
  SEARCH_CONTEXT_WRAP,
} from './index'
import type { ReactNode } from 'react'
import { render, screen } from '@/tests/test-utils'
import userEvent from '@testing-library/user-event'
import type { Notification } from '@/store/notificationsSlice'
import type { RootState } from '@/store'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import { TxModalContext, type TxModalContextType } from '@/components/tx-flow'
import { TxFlowSafeContext } from '@/components/tx-flow/safe-scope/txFlowSafe'
import { wcPopupStore } from '@/features/walletconnect/public/store/wcPopupStore'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'

const mockWalletPopover = jest.fn()
const mockGlobalSearchModal = jest.fn()
const mockGlobalSearchInput = jest.fn()
const mockWalletConnectWidget = jest.fn()
jest.mock('@/features/wallet/public/components/WalletPopover', () => ({
  __esModule: true,
  default: (props: object) => mockWalletPopover(props),
}))
jest.mock('@/features/global-search/public/components/GlobalSearchModal', () => ({
  __esModule: true,
  default: (props: object) => mockGlobalSearchModal(props),
}))
jest.mock('@/features/global-search/public/components/GlobalSearchInput', () => ({
  __esModule: true,
  default: (props: object) => mockGlobalSearchInput(props),
}))
jest.mock('@/features/walletconnect/public/components/WalletConnectWidget', () => ({
  __esModule: true,
  default: (props: object) => mockWalletConnectWidget(props),
}))

type FeatureComponent = (props: never) => ReactNode

const setFeatureComponents = (components: {
  WalletPopover: FeatureComponent
  GlobalSearchModal: FeatureComponent
  GlobalSearchInput: FeatureComponent
  WalletConnectWidget: FeatureComponent
}) => {
  mockWalletPopover.mockImplementation(components.WalletPopover)
  mockGlobalSearchModal.mockImplementation(components.GlobalSearchModal)
  mockGlobalSearchInput.mockImplementation(components.GlobalSearchInput)
  mockWalletConnectWidget.mockImplementation(components.WalletConnectWidget)
}

const mockWallet = { address: '0x1234567890abcdef1234567890abcdef12345678', balance: '0' }

const mockUseIsMobile = jest.fn(() => false)
jest.mock('@safe-global/views/hooks/use-mobile', () => ({
  useIsMobile: () => mockUseIsMobile(),
}))

const mockUseIsBelowMd = jest.fn(() => false)
jest.mock('@/hooks/useMediaQuery', () => ({
  ...jest.requireActual('@/hooks/useMediaQuery'),
  useIsBelowMd: () => mockUseIsBelowMd(),
}))

jest.mock('@/features/wallet/public/hooks/useWalletPopover', () => ({
  __esModule: true,
  default: () => ({
    wallet: mockWallet,
    open: false,
    anchorEl: null,
    handleClick: jest.fn(),
    handleClose: jest.fn(),
  }),
}))

jest.mock('@walletconnect/core', () => ({ Core: jest.fn() }))
jest.mock('@reown/walletkit', () => ({
  WalletKit: {
    init: () => Promise.resolve({ getActiveSessions: () => ({}), on: jest.fn(), off: jest.fn() }),
  },
}))

const mockUseDraftBatch = jest.fn<unknown[], []>(() => [])
jest.mock('@/features/batching/public/hooks/useDraftBatch', () => ({
  ...jest.requireActual('@/features/batching/public/hooks/useDraftBatch'),
  useDraftBatch: () => mockUseDraftBatch(),
}))
jest.mock('@/features/batching/public/components/BatchTooltip', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => children,
}))

const mockUseSafeAddress = jest.fn<string, []>(() => '')
jest.mock('@/hooks/useSafeAddress', () => ({
  __esModule: true,
  default: () => mockUseSafeAddress(),
}))

const mockUseSafeAddressFromUrl = jest.fn<string, []>(() => '')
jest.mock('@/hooks/useSafeAddressFromUrl', () => ({
  useSafeAddressFromUrl: () => mockUseSafeAddressFromUrl(),
}))
jest.mock('@/features/spaces/public/hooks/useIsUnifiedShell', () => ({ useIsUnifiedShell: () => false }))

const mockUseIsSafeOwner = jest.fn(() => false)
jest.mock('@/hooks/useIsSafeOwner', () => ({
  __esModule: true,
  default: () => mockUseIsSafeOwner(),
}))

const mockUseIsWalletProposer = jest.fn(() => false)
jest.mock('@/hooks/useProposers', () => ({
  useIsWalletProposer: () => mockUseIsWalletProposer(),
}))

const mockIsSpaceRoute = jest.fn(() => true)
jest.mock('@/hooks/useIsSpaceRoute', () => ({
  useIsSpaceRoute: () => mockIsSpaceRoute(),
}))

const mockUsePathname = jest.fn<string, []>(() => '/home')
jest.mock('next/navigation', () => ({
  ...jest.requireActual('next/navigation'),
  usePathname: () => mockUsePathname(),
}))

jest.mock('@/components/common/SpaceSafeBar', () => {
  const MockSpaceSafeBar = ({ lockedSafe }: { lockedSafe?: { chainId: string; safeAddress: string } }) => (
    <div
      data-testid="space-safe-bar"
      data-locked-safe={lockedSafe ? `${lockedSafe.chainId}:${lockedSafe.safeAddress}` : ''}
    />
  )
  MockSpaceSafeBar.displayName = 'SpaceSafeBar'
  return { __esModule: true, default: MockSpaceSafeBar }
})

jest.mock('@/components/settings/PushNotifications/hooks/useShowNotificationsRenewalMessage', () => ({
  useShowNotificationsRenewalMessage: jest.fn(),
}))

jest.mock('@/services/analytics', () => ({
  trackEvent: jest.fn(),
}))
jest.mock('@/services/analytics/events/overview', () => ({
  ...jest.requireActual('@/services/analytics/events/overview'),
  OVERVIEW_EVENTS: {
    NOTIFICATION_CENTER: 'notification_center',
    OPEN_ONBOARD: { action: 'Open wallet modal', category: 'overview' },
  },
  OVERVIEW_LABELS: { top_bar: 'top_bar' },
}))
jest.mock('@/services/analytics/events/batching', () => ({
  ...jest.requireActual('@/services/analytics/events/batching'),
  BATCH_EVENTS: { BATCH_SIDEBAR_OPEN: { action: 'Batch sidebar open', category: 'batching' } },
}))

jest.mock('@/services/analytics/events/spaces', () => ({
  SPACE_EVENTS: {
    WALLET_SWITCHED: { action: 'wallet_switched', category: 'spaces' },
    WALLET_DISCONNECTED: { action: 'wallet_disconnected', category: 'spaces' },
  },
}))

const mockUseCurrentSpaceId = jest.fn<string | null, []>(() => 'space-42')
jest.mock('@/features/spaces/public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: () => mockUseCurrentSpaceId(),
}))
jest.mock('@/features/spaces/public/components/HeaderNavigation', () => ({
  get HeaderNavigation() {
    return jest.requireActual('@/features/spaces/public/components/HeaderNavigation').HeaderNavigation
  },
}))
jest.mock('@/features/spaces/public/components/HeaderAccountInfo', () => ({
  __esModule: true,
  default: () => <div data-testid="header-account-info" />,
}))

jest.mock(
  '@/components/notification-center/NotificationCenterList',
  () =>
    function NotificationCenterList() {
      return <div>NotificationCenterList</div>
    },
)

const createNotification = (overrides: Partial<Notification> = {}): Notification => ({
  id: Math.random().toString(32).slice(2),
  message: 'Test notification',
  groupKey: 'test',
  variant: 'info',
  timestamp: Date.now(),
  isRead: false,
  isDismissed: false,
  ...overrides,
})

describe('Topbar', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseDraftBatch.mockReturnValue([])
    mockUseIsMobile.mockReturnValue(false)
    mockUseIsBelowMd.mockReturnValue(false)
    mockIsSpaceRoute.mockReturnValue(true)
    mockUsePathname.mockReturnValue('/home')
    mockUseSafeAddressFromUrl.mockReturnValue('')
    mockUseSafeAddress.mockReturnValue('')
    mockUseIsSafeOwner.mockReturnValue(false)
    mockUseIsWalletProposer.mockReturnValue(false)
    setFeatureComponents({
      WalletPopover: () => null,
      GlobalSearchModal: () => null,
      GlobalSearchInput: () => null,
      WalletConnectWidget: () => null,
    })
  })

  it('renders the wallet address in HeaderNavigation', () => {
    render(<Topbar />)
    expect(screen.getByText('0x1234...5678')).toBeInTheDocument()
  })

  describe('on a Safe page', () => {
    const safeInfo = extendedSafeInfoBuilder().build()
    const PAIRING_PROMPT = /paste the pairing code/i

    const renderOnSafePage = () =>
      render(<Topbar />, {
        initialReduxState: { safeInfo: { data: safeInfo, loading: false, loaded: true } },
      })

    beforeEach(() => {
      wcPopupStore.setStore(false)
      mockIsSpaceRoute.mockReturnValue(false)
      mockUseSafeAddress.mockReturnValue(safeInfo.address.value)
      setFeatureComponents({
        WalletPopover: () => null,
        GlobalSearchModal: () => null,
        GlobalSearchInput: () => null,
        // The real UI, not the gated lazy wrapper: it must render on the first pass, without NATIVE_WALLETCONNECT
        WalletConnectWidget: jest.requireActual('@/features/walletconnect/components/WalletConnectUi').default,
      })
    })

    it('opens the notifications popover when the notifications button is clicked', async () => {
      const user = userEvent.setup()
      renderOnSafePage()
      expect(screen.queryByTestId('notifications-title')).not.toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Notifications' }))

      expect(screen.getByTestId('notifications-title')).toBeInTheDocument()
    })

    it('shows the Batch button', () => {
      renderOnSafePage()

      expect(screen.getByLabelText('Batch transactions')).toBeInTheDocument()
    })

    it('counts the transactions in the draft batch on the Batch button', () => {
      mockUseDraftBatch.mockReturnValue([{}])

      renderOnSafePage()

      expect(screen.getByLabelText('1 batched transactions')).toBeInTheDocument()
    })

    it('opens the WalletConnect pairing popup when the WalletConnect button is clicked', async () => {
      const user = userEvent.setup()
      renderOnSafePage()
      expect(screen.queryByText(PAIRING_PROMPT)).not.toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'WalletConnect' }))

      expect(await screen.findByText(PAIRING_PROMPT)).toBeInTheDocument()
    })
  })

  it('hides the Batch button on a page without a Safe', () => {
    mockIsSpaceRoute.mockReturnValue(false)
    mockUseSafeAddress.mockReturnValue('')

    render(<Topbar />)

    expect(screen.queryByLabelText('Batch transactions')).not.toBeInTheDocument()
  })

  it('renders notification badge when there are unread notifications', () => {
    const initialReduxState: Partial<RootState> = {
      notifications: [createNotification(), createNotification()],
    }

    render(<Topbar />, { initialReduxState })

    expect(screen.getByLabelText('2 unread messages')).toBeInTheDocument()
  })

  it('does not render notification badge when there are no unread notifications', () => {
    render(<Topbar />)
    expect(screen.queryByLabelText(/unread messages/)).not.toBeInTheDocument()
  })

  it('does not count errors in the badge', () => {
    const initialReduxState: Partial<RootState> = {
      notifications: [createNotification(), createNotification({ variant: 'error' })],
    }

    render(<Topbar />, { initialReduxState })

    expect(screen.getByLabelText('1 unread messages')).toBeInTheDocument()
  })

  it('does not count read notifications in the badge', () => {
    const initialReduxState: Partial<RootState> = {
      notifications: [createNotification({ isRead: true }), createNotification()],
    }

    render(<Topbar />, { initialReduxState })

    expect(screen.getByLabelText('1 unread messages')).toBeInTheDocument()
  })

  describe('route-based left content', () => {
    it('does not render SpaceSafeBar on space routes', () => {
      mockIsSpaceRoute.mockReturnValue(true)
      render(<Topbar />)
      expect(screen.queryByTestId('space-safe-bar')).not.toBeInTheDocument()
    })

    it('renders SpaceSafeBar on non-space routes', () => {
      mockIsSpaceRoute.mockReturnValue(false)
      render(<Topbar />)
      expect(screen.getByTestId('space-safe-bar')).toBeInTheDocument()
    })

    it('renders SpaceSafeBar on space routes when a transaction modal is open for a Safe', () => {
      mockIsSpaceRoute.mockReturnValue(true)
      mockUseSafeAddress.mockReturnValue('0x1234567890123456789012345678901234567890')
      const txModalValue: TxModalContextType = {
        txFlow: <div data-testid="mock-tx-flow" />,
        setTxFlow: jest.fn(),
        setFullWidth: jest.fn(),
      }
      render(
        <TxModalContext.Provider value={txModalValue}>
          <Topbar />
        </TxModalContext.Provider>,
      )
      expect(screen.getByTestId('space-safe-bar')).toBeInTheDocument()
    })

    describe('on a space route when the open flow has no URL Safe', () => {
      const renderTopbar = (txFlow: TxModalContextType['txFlow']) =>
        render(
          <TxModalContext.Provider value={{ txFlow, setTxFlow: jest.fn(), setFullWidth: jest.fn() }}>
            <Topbar />
          </TxModalContext.Provider>,
        )

      beforeEach(() => {
        mockIsSpaceRoute.mockReturnValue(true)
        mockUsePathname.mockReturnValue('/spaces/transactions')
        mockUseSafeAddress.mockReturnValue('')
        setFeatureComponents({
          WalletPopover: () => null,
          GlobalSearchModal: () => null,
          GlobalSearchInput: () => <div data-testid="global-search-input" />,
          WalletConnectWidget: () => null,
        })
      })

      it('shows the search input while no flow is open', () => {
        renderTopbar(undefined)

        expect(screen.getByTestId('global-search-input')).toBeInTheDocument()
      })

      it('shows neither the search input nor the safe bar while a flow is open', () => {
        renderTopbar(<div data-testid="mock-tx-flow" />)

        expect(screen.queryByTestId('global-search-input')).not.toBeInTheDocument()
        expect(screen.queryByTestId('space-safe-bar')).not.toBeInTheDocument()
      })

      it('shows the search input again once the flow is closed', () => {
        const { rerender } = renderTopbar(<div data-testid="mock-tx-flow" />)

        rerender(
          <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow: jest.fn(), setFullWidth: jest.fn() }}>
            <Topbar />
          </TxModalContext.Provider>,
        )

        expect(screen.getByTestId('global-search-input')).toBeInTheDocument()
      })

      it('does not reserve a row for the hidden search input', () => {
        const { container } = renderTopbar(<div data-testid="mock-tx-flow" />)
        const context = [...(container.querySelector('header')?.children ?? [])].at(-2)

        expect(context?.className).not.toMatch(/basis-full/)
        expect(context?.className).not.toContain(SEARCH_CONTEXT_HEIGHT)
        expect(context?.className).toContain('mr-auto')
      })
    })

    describe('with a Workspace flow that acts on a scoped Safe', () => {
      const flowSafe = { chainId: '137', safeAddress: '0x1234567890123456789012345678901234567890' }
      const renderWithScopedFlow = () =>
        render(
          <TxModalContext.Provider
            value={{ txFlow: <div data-testid="mock-tx-flow" />, setTxFlow: jest.fn(), setFullWidth: jest.fn() }}
          >
            <TxFlowSafeContext.Provider value={flowSafe}>
              <Topbar />
            </TxFlowSafeContext.Provider>
          </TxModalContext.Provider>,
        )

      it('shows the Safe bar locked to that Safe, though the URL has none', () => {
        mockIsSpaceRoute.mockReturnValue(true)
        mockUseSafeAddress.mockReturnValue('')
        renderWithScopedFlow()

        expect(screen.getByTestId('space-safe-bar')).toHaveAttribute(
          'data-locked-safe',
          `${flowSafe.chainId}:${flowSafe.safeAddress}`,
        )
      })

      it('shows the locked Safe bar in place of the logo on the policies route', () => {
        mockIsSpaceRoute.mockReturnValue(true)
        mockUsePathname.mockReturnValue('/spaces/policies')
        renderWithScopedFlow()

        expect(screen.getByTestId('space-safe-bar')).toBeInTheDocument()
        expect(screen.queryByTestId('logo-image')).not.toBeInTheDocument()
      })
    })

    it('does not lock the Safe bar of a flow whose Safe comes from the URL', () => {
      mockIsSpaceRoute.mockReturnValue(true)
      mockUseSafeAddress.mockReturnValue('0x1234567890123456789012345678901234567890')
      render(
        <TxModalContext.Provider
          value={{ txFlow: <div data-testid="mock-tx-flow" />, setTxFlow: jest.fn(), setFullWidth: jest.fn() }}
        >
          <Topbar />
        </TxModalContext.Provider>,
      )

      expect(screen.getByTestId('space-safe-bar')).toHaveAttribute('data-locked-safe', '')
    })

    it('renders SafeLogo on the policies route, with neither the safe bar nor the search input', () => {
      mockIsSpaceRoute.mockReturnValue(true)
      mockUsePathname.mockReturnValue('/spaces/policies')
      setFeatureComponents({
        WalletPopover: () => null,
        GlobalSearchModal: () => null,
        GlobalSearchInput: () => <div data-testid="global-search-input" />,
        WalletConnectWidget: () => null,
      })
      const txModalValue: TxModalContextType = {
        txFlow: <div data-testid="mock-tx-flow" />,
        setTxFlow: jest.fn(),
        setFullWidth: jest.fn(),
      }
      render(
        <TxModalContext.Provider value={txModalValue}>
          <Topbar />
        </TxModalContext.Provider>,
      )
      expect(screen.getByTestId('logo-image')).toBeInTheDocument()
      expect(screen.queryByTestId('space-safe-bar')).not.toBeInTheDocument()
      expect(screen.queryByTestId('global-search-input')).not.toBeInTheDocument()
    })

    it('renders SafeLogo on settings routes when no safe address is in the URL', () => {
      mockIsSpaceRoute.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/settings/setup')
      mockUseSafeAddressFromUrl.mockReturnValue('')
      const { container } = render(<Topbar />)
      expect(screen.queryByTestId('space-safe-bar')).not.toBeInTheDocument()
      expect(screen.getByTestId('logo-image')).toBeInTheDocument()
      // Logo row is short — header centers items vertically so the logo aligns with the right-side button group
      expect(container.querySelector('header')?.className).toMatch(/items-center/)
      expect(container.querySelector('header')?.className).not.toMatch(/items-start/)
    })

    it('renders SpaceSafeBar on settings routes when a safe address is in the URL', () => {
      mockIsSpaceRoute.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/settings/setup')
      mockUseSafeAddressFromUrl.mockReturnValue('0x1234567890abcdef1234567890abcdef12345678')
      const { container } = render(<Topbar />)
      expect(screen.getByTestId('space-safe-bar')).toBeInTheDocument()
      expect(screen.queryByTestId('logo-image')).not.toBeInTheDocument()
      // Default top alignment is preserved when the SpaceSafeBar is shown
      expect(container.querySelector('header')?.className).toMatch(/items-start/)
    })

    it.each([['/welcome/accounts'], ['/welcome/spaces']])(
      'renders SafeLogo instead of the search input on %s',
      (pathname) => {
        mockIsSpaceRoute.mockReturnValue(false)
        mockUsePathname.mockReturnValue(pathname)
        const { container } = render(<Topbar />)
        expect(screen.getByTestId('logo-image')).toBeInTheDocument()
        expect(screen.queryByTestId('space-safe-bar')).not.toBeInTheDocument()
        // The compact logo aligns with the action group instead of top-anchoring the selector row
        expect(container.querySelector('header')?.className).toMatch(/items-center/)
      },
    )

    it('keeps the compact logo inline but wraps the wide selector on narrow headers', () => {
      mockIsSpaceRoute.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/welcome/accounts')
      const { container: logoContainer } = render(<Topbar />)
      // The logo group must not take a full-width row that pushes it below the actions
      expect(logoContainer.querySelector('header')?.outerHTML).not.toMatch(/basis-full/)

      // The wide left content (selector/search) still drops to its own row when cramped
      mockIsSpaceRoute.mockReturnValue(true)
      mockUsePathname.mockReturnValue('/home')
      const { container: selectorContainer } = render(<Topbar />)
      expect(selectorContainer.querySelector('header')?.outerHTML).toMatch(/basis-full/)
    })

    it('renders the account info slot next to the wallet section', () => {
      mockIsSpaceRoute.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/welcome/accounts')
      render(<Topbar />)
      expect(screen.getByTestId('header-account-info')).toBeInTheDocument()
    })
  })

  // jsdom loads no CSS, so these check which layout branch the left slot took, not the resulting
  // geometry: the logo variant must not inherit the wrapping the wide variants need, or it drops
  // onto a second row below the actions and (below md) right-aligns there. Real widths were
  // measured in a browser; see the Playwright gap noted in the PR.
  describe('single-row layout on logo routes', () => {
    const groups = (container: HTMLElement) => {
      const header = container.querySelector('header')
      if (!header) throw new Error('header not found')
      const [context, actions] = [...header.children].slice(-2)
      return { header, context, actions }
    }

    const LOGO_ROUTES = [['/welcome/accounts'], ['/welcome/spaces'], ['/settings/appearance']]

    it.each(LOGO_ROUTES)('keeps the logo and the actions on one row on %s', (pathname) => {
      mockIsSpaceRoute.mockReturnValue(false)
      mockUsePathname.mockReturnValue(pathname)

      const { context, actions } = groups(render(<Topbar />).container)

      expect(context).toContainElement(screen.getByTestId('logo-image'))
      // The logo opts out of both variants' thresholds — it always fits beside the actions.
      expect(context.className).not.toMatch(/basis-full/)
      expect(actions.className).not.toMatch(/order-first/)
      // The context's auto margin is what parks the actions on the right edge.
      expect(context.className).toContain('mr-auto')
    })

    it.each(LOGO_ROUTES)('centers the short logo row against the actions card on %s', (pathname) => {
      mockIsSpaceRoute.mockReturnValue(false)
      mockUsePathname.mockReturnValue(pathname)

      const { header } = groups(render(<Topbar />).container)

      expect(header.className).toMatch(/items-center/)
      expect(header.className).not.toMatch(/items-start/)
    })

    it('uses the wider safe-bar threshold for the safe-selector variant', () => {
      mockIsSpaceRoute.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/home')

      const { header, context } = groups(render(<Topbar />).container)

      expect(context).toContainElement(screen.getByTestId('space-safe-bar'))
      expect(context.className).toContain(SAFE_BAR_CONTEXT_WRAP)
      expect(header.className).toMatch(/items-start/)
      // A floor, not a fixed height: the bar wraps internally at narrow widths, and against a fixed
      // h-14 the slot's items-center centred the overflow — half of it spilling up into the actions.
      expect(context.className).toContain(SAFE_BAR_CONTEXT_HEIGHT)
      expect(context.className).not.toMatch(/(?:^|\s)h-14(?:\s|$)/)
    })

    // The search input is ~335px narrower than the safe bar, so sharing the safe bar's threshold
    // stranded it on its own row while ~600px of the header was still empty.
    it('uses the narrower search threshold for the global-search variant', () => {
      mockIsSpaceRoute.mockReturnValue(true)
      mockUsePathname.mockReturnValue('/spaces')

      const { context } = groups(render(<Topbar />).container)

      // The search variant is the one the safe bar is NOT in (GlobalSearchInput is stubbed to null
      // by the feature mock, so there is no element of its own to assert on).
      expect(screen.queryByTestId('space-safe-bar')).not.toBeInTheDocument()
      expect(context.className).toContain(SEARCH_CONTEXT_WRAP)
      expect(context.className).not.toContain(SAFE_BAR_CONTEXT_WRAP)
      expect(context.className).not.toMatch(/order-last/)
      // This variant keeps the FIXED height: the search input sizes itself with `h-full`, which
      // needs a definite parent — a min-height would leave it collapsed to its content.
      expect(context.className).toContain(SEARCH_CONTEXT_HEIGHT)
      expect(context.className).not.toContain(SAFE_BAR_CONTEXT_HEIGHT)
    })

    // The three below pin the *shape* of the wrap rules, not just that the named constants are
    // applied — asserting the constants alone passed while all three of these were broken.
    it('does not give the actions card a full-basis, which would stretch it across the wrapped row', () => {
      mockIsSpaceRoute.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/home')

      const { context, actions } = groups(render(<Topbar />).container)

      // The context slot's basis-full already consumes the line and pushes the actions below it.
      expect(context.className).toContain('basis-full')
      // Repeating it on the actions set the painted card's *width* to the whole row, leaving its
      // chips at the left of a wide empty white area.
      expect(actions.className).not.toContain('basis-full')
    })

    it('leaves the search in DOM order so it does not flip sides as the row wraps', () => {
      mockIsSpaceRoute.mockReturnValue(true)
      mockUsePathname.mockReturnValue('/spaces')

      const { context } = groups(render(<Topbar />).container)

      expect(context.className).not.toMatch(/order-last/)
      expect(context.className).toContain('basis-full')
    })

    it('stacks the account card above the context with both rows on the left edge', () => {
      mockIsSpaceRoute.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/home')

      const { context, actions } = groups(render(<Topbar />).container)

      // The context is what moves, not the actions — reordering from the actions' side put them
      // ahead of the burger and pushed it onto a row of its own.
      expect(context.className).toMatch(/order-last/)
      expect(actions.className).not.toMatch(/order-first/)
      // The card has no margin of its own, so a row it has to itself starts on the page's left padding.
      expect(actions.className).not.toMatch(/ml-auto/)
      // And the search is not right-aligned inside its full-width slot, which would put the two
      // rows on a diagonal.
      expect(context.className).not.toMatch(/justify-end/)
    })

    // Above the forced-wrap threshold the pair can still outgrow the row (the safe bar's width follows
    // its content), and flexbox wraps on its own. The only thing deciding the alignment of a row a
    // group has to itself is a margin on that group, so neither may right-align itself.
    it.each([['/home'], ['/spaces']])(
      'relies on the context margin alone to right-align the actions on %s',
      (pathname) => {
        mockIsSpaceRoute.mockReturnValue(pathname === '/spaces')
        mockUsePathname.mockReturnValue(pathname)

        const { context, actions } = groups(render(<Topbar />).container)

        expect(context.className).toContain('mr-auto')
        expect(actions.className).not.toMatch(/ml-auto|ml-0|justify-end/)
      },
    )

    it('leaves the sidebar burger first in the header so it holds the top row', () => {
      mockIsSpaceRoute.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/home')
      mockUseIsBelowMd.mockReturnValue(true)

      const { header, context } = groups(render(<Topbar onMenuToggle={jest.fn()} />).container)
      const burger = screen.getByRole('button', { name: 'Open sidebar menu' })

      // First child and carrying no order class of its own, so nothing can push it below the fold:
      // the context reorders around it. Inside the context slot it travelled down with it instead.
      expect(header.firstElementChild).toBe(burger)
      expect(context).not.toContainElement(burger)
      // Anchored to a class boundary — an unanchored /order-/ also matches `border-*`.
      expect(burger.className).not.toMatch(/(?:^|\s)(?:@\S+:)?order-/)
    })
  })

  describe('search button visibility', () => {
    it('shows the search button on non-space, non-welcome routes', () => {
      mockIsSpaceRoute.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/home')
      render(<Topbar />)
      expect(screen.getByRole('button', { name: /search/i })).toBeInTheDocument()
    })

    it('hides the search button on /welcome/accounts', () => {
      mockIsSpaceRoute.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/welcome/accounts')
      render(<Topbar />)
      expect(screen.queryByRole('button', { name: /search/i })).not.toBeInTheDocument()
    })

    it('hides the search button on /welcome/spaces', () => {
      mockIsSpaceRoute.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/welcome/spaces')
      render(<Topbar />)
      expect(screen.queryByRole('button', { name: /search/i })).not.toBeInTheDocument()
    })

    it('shows the search button on other welcome subpaths', () => {
      mockIsSpaceRoute.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/welcome')
      render(<Topbar />)
      expect(screen.getByRole('button', { name: /search/i })).toBeInTheDocument()
    })
  })

  describe('batch button role gating', () => {
    const SAFE_ADDRESS = '0x1234567890123456789012345678901234567890'
    const BATCH_BUTTON_LABEL = 'Batch transactions'

    beforeEach(() => {
      mockIsSpaceRoute.mockReturnValue(false)
      mockUseSafeAddress.mockReturnValue(SAFE_ADDRESS)
    })

    it.each([
      { role: 'an owner', isSafeOwner: true, isProposer: false },
      { role: 'a proposer who is also an owner', isSafeOwner: true, isProposer: true },
      { role: 'a connected non-owner who is not a proposer', isSafeOwner: false, isProposer: false },
    ])('shows the batch button to $role', ({ isSafeOwner, isProposer }) => {
      mockUseIsSafeOwner.mockReturnValue(isSafeOwner)
      mockUseIsWalletProposer.mockReturnValue(isProposer)

      render(<Topbar />)

      expect(screen.getByLabelText(BATCH_BUTTON_LABEL)).toBeInTheDocument()
    })

    it('hides the batch button from a proposer who is not an owner', () => {
      mockUseIsWalletProposer.mockReturnValue(true)

      render(<Topbar />)

      expect(screen.queryByLabelText(BATCH_BUTTON_LABEL)).not.toBeInTheDocument()
    })

    it('hides the batch button from an owner when there is no Safe address', () => {
      mockUseSafeAddress.mockReturnValue('')
      mockUseIsSafeOwner.mockReturnValue(true)

      render(<Topbar />)

      expect(screen.queryByLabelText(BATCH_BUTTON_LABEL)).not.toBeInTheDocument()
    })
  })

  describe('wallet tracking', () => {
    beforeEach(() => {
      mockUseCurrentSpaceId.mockReturnValue('space-42')
      setFeatureComponents({
        WalletPopover: ({
          onWalletSwitch,
          onWalletDisconnect,
        }: {
          onWalletSwitch?: () => void
          onWalletDisconnect?: () => void
        }) => (
          <>
            <button onClick={onWalletSwitch}>trigger-switch</button>
            <button onClick={onWalletDisconnect}>trigger-disconnect</button>
          </>
        ),
        GlobalSearchModal: () => null,
        GlobalSearchInput: () => null,
        WalletConnectWidget: () => null,
      })
    })

    it('fires WALLET_SWITCHED with spaceId as GA label and Mixpanel param', () => {
      render(<Topbar />)
      screen.getByText('trigger-switch').click()

      expect(trackEvent).toHaveBeenCalledWith(
        { ...SPACE_EVENTS.WALLET_SWITCHED, label: 'space-42' },
        { spaceId: 'space-42' },
      )
    })

    it('fires WALLET_DISCONNECTED with spaceId as GA label and Mixpanel param', () => {
      render(<Topbar />)
      screen.getByText('trigger-disconnect').click()

      expect(trackEvent).toHaveBeenCalledWith(
        { ...SPACE_EVENTS.WALLET_DISCONNECTED, label: 'space-42' },
        { spaceId: 'space-42' },
      )
    })

    it('fires WALLET_SWITCHED exactly once per click', () => {
      render(<Topbar />)
      screen.getByText('trigger-switch').click()

      expect(trackEvent).toHaveBeenCalledTimes(1)
    })

    it('fires WALLET_DISCONNECTED exactly once per click', () => {
      render(<Topbar />)
      screen.getByText('trigger-disconnect').click()

      expect(trackEvent).toHaveBeenCalledTimes(1)
    })

    it('does not fire when spaceId is null (outside Spaces)', () => {
      mockUseCurrentSpaceId.mockReturnValue(null)
      render(<Topbar />)
      screen.getByText('trigger-switch').click()
      screen.getByText('trigger-disconnect').click()

      expect(trackEvent).not.toHaveBeenCalled()
    })
  })

  describe('mobile', () => {
    beforeEach(() => {
      mockUseIsMobile.mockReturnValue(true)
      mockUseIsBelowMd.mockReturnValue(true)
    })

    afterEach(() => {
      mockUseIsBelowMd.mockReturnValue(false)
    })

    it('shows the sidebar menu button when on mobile and onMenuToggle is provided', () => {
      const onMenuToggle = jest.fn()
      render(<Topbar onMenuToggle={onMenuToggle} />)
      expect(screen.getByRole('button', { name: /open sidebar menu/i })).toBeInTheDocument()
    })

    it('calls onMenuToggle with a toggle function when the menu button is clicked', async () => {
      const user = userEvent.setup()
      const onMenuToggle = jest.fn()
      render(<Topbar onMenuToggle={onMenuToggle} />)

      await user.click(screen.getByRole('button', { name: /open sidebar menu/i }))

      expect(onMenuToggle).toHaveBeenCalledTimes(1)
      const setStateArg = onMenuToggle.mock.calls[0][0] as (prev: boolean) => boolean
      expect(typeof setStateArg).toBe('function')
      expect(setStateArg(false)).toBe(true)
      expect(setStateArg(true)).toBe(false)
    })
  })
})
