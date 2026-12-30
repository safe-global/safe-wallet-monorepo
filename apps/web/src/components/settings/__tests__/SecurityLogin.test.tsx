import type * as HnBannerModule from '@/features/hypernative/public/components/HnBanner'
import type * as UseBannerVisibilityModule from '@/features/hypernative/public/hooks/useBannerVisibility'
import { faker } from '@faker-js/faker'
import { render, screen } from '@/tests/test-utils'
import SecurityLogin from '../SecurityLogin'
import { FEATURES } from '@safe-global/utils/utils/chains'
import * as useChainsHooks from '@/hooks/useChains'
import * as useIsSafeOwnerHook from '@/hooks/useIsSafeOwner'
import * as useVisibleBalancesHook from '@/hooks/useVisibleBalances'
import * as useIsOutreachSafeHook from '@/features/targeted-features/public/hooks/useIsOutreachSafe'
import * as useWalletHook from '@/hooks/wallets/useWallet'
import { connectedWalletBuilder } from '@/tests/builders/wallet'

// Mock the hypernative hooks at their source modules so internal (relative-import) callers
// like useBannerVisibility are intercepted too — a barrel-namespace spy would not reach them
const mockUseIsHypernativeFeature = vi.fn()
const mockUseIsHypernativeGuard = vi.fn()
const mockUseBannerStorage = vi.fn()

vi.mock('@/features/hypernative/public/hooks/useIsHypernativeFeature', async () => ({
  ...(await vi.importActual('@/features/hypernative/public/hooks/useIsHypernativeFeature')),
  useIsHypernativeFeature: () => mockUseIsHypernativeFeature(),
}))

vi.mock('@/features/hypernative/public/hooks/useIsHypernativeGuard', async () => ({
  ...(await vi.importActual('@/features/hypernative/public/hooks/useIsHypernativeGuard')),
  useIsHypernativeGuard: () => mockUseIsHypernativeGuard(),
}))

vi.mock('@/features/hypernative/public/hooks/useBannerStorage', async () => ({
  ...(await vi.importActual('@/features/hypernative/public/hooks/useBannerStorage')),
  useBannerStorage: (...args: unknown[]) => mockUseBannerStorage(...args),
}))

// Mock HnBannerForSettings with simulated HOC behavior
vi.mock('@/features/hypernative/public/components/HnBanner', async () => {
  const actual = await vi.importActual<typeof HnBannerModule>('@/features/hypernative/public/components/HnBanner')
  const { useBannerVisibility, BannerType } = await vi.importActual<typeof UseBannerVisibilityModule>(
    '@/features/hypernative/public/hooks/useBannerVisibility',
  )
  return {
    ...actual,
    HnBannerForSettings: () => {
      const { showBanner, loading } = useBannerVisibility(BannerType.Settings)
      if (loading || !showBanner) {
        return null
      }
      return <div data-testid="hn-banner-for-settings">HnBannerForSettings</div>
    },
  }
})

// The public banner renders the component below, which simulates the HOC behavior
vi.mock('@/features/hypernative/public/components/HnActivatedSettingsBanner', () => ({
  default: () => MockHnActivatedSettingsBanner(),
}))

// Mock SecuritySettings to avoid rendering the full component
vi.mock('../SecuritySettings', () => ({
  default: () => <div data-testid="security-settings">SecuritySettings</div>,
}))

vi.mock('@/features/recovery/components/RecoverySettings', () => ({
  default: () => <div data-testid="recovery-settings">RecoverySettings</div>,
}))

// Component that simulates HOC behavior (withHnFeature -> withGuardCheck -> withOwnerCheck)
const MockHnActivatedSettingsBanner = () => {
  const isEnabled = mockUseIsHypernativeFeature()
  const { isHypernativeGuard, loading } = mockUseIsHypernativeGuard()
  const isOwner = useIsSafeOwnerHook.default()

  if (!isEnabled || loading || !isHypernativeGuard || !isOwner) {
    return null
  }

  return <div data-testid="hn-activated-banner-for-settings">HnActivatedBannerForSettings</div>
}

describe('SecurityLogin', () => {
  const mockWallet = connectedWalletBuilder().build()

  beforeEach(() => {
    vi.clearAllMocks()

    // Default mocks - feature enabled, wallet connected, owner, sufficient balance, not targeted
    vi.spyOn(useChainsHooks, 'useHasFeature').mockReturnValue(false)
    mockUseIsHypernativeFeature.mockReturnValue(true)
    vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
    vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
    mockUseBannerStorage.mockReturnValue(true)
    vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
      balances: { fiatTotal: '2000000', items: [] },
      loaded: true,
      loading: false,
    })
    vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: false, loading: false })
  })

  describe('when Hypernative guard is active', () => {
    beforeEach(() => {
      mockUseIsHypernativeGuard.mockReturnValue({
        isHypernativeGuard: true,
        loading: false,
      })
    })

    it('should show HnActivatedBannerForSettings when guard is active and user is owner', () => {
      render(<SecurityLogin />)

      expect(screen.getByTestId('hn-activated-banner-for-settings')).toBeInTheDocument()
      expect(screen.queryByTestId('hn-banner-for-settings')).not.toBeInTheDocument()
    })

    it('should NOT show HnActivatedBannerForSettings when guard is active but user is not owner', () => {
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(false)

      render(<SecurityLogin />)

      expect(screen.queryByTestId('hn-activated-banner-for-settings')).not.toBeInTheDocument()
      expect(screen.queryByTestId('hn-banner-for-settings')).not.toBeInTheDocument()
    })

    it('should NOT show HnActivatedBannerForSettings when guard is active but feature is disabled', () => {
      mockUseIsHypernativeFeature.mockReturnValue(false)

      render(<SecurityLogin />)

      expect(screen.queryByTestId('hn-activated-banner-for-settings')).not.toBeInTheDocument()
      expect(screen.queryByTestId('hn-banner-for-settings')).not.toBeInTheDocument()
    })

    it('should NOT show HnBannerForSettings when guard is active (mutual exclusivity)', () => {
      render(<SecurityLogin />)

      expect(screen.getByTestId('hn-activated-banner-for-settings')).toBeInTheDocument()
      expect(screen.queryByTestId('hn-banner-for-settings')).not.toBeInTheDocument()
    })
  })

  describe('when Hypernative guard is NOT active', () => {
    beforeEach(() => {
      mockUseIsHypernativeGuard.mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })
    })

    it('should show HnBannerForSettings when guard is not active and all conditions are met', () => {
      render(<SecurityLogin />)

      expect(screen.getByTestId('hn-banner-for-settings')).toBeInTheDocument()
      expect(screen.queryByTestId('hn-activated-banner-for-settings')).not.toBeInTheDocument()
    })

    it('should show HnBannerForSettings for targeted Safe even with insufficient balance', () => {
      vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: false })
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '0.5', items: [] },
        loaded: true,
        loading: false,
      })

      render(<SecurityLogin />)

      expect(screen.getByTestId('hn-banner-for-settings')).toBeInTheDocument()
      expect(screen.queryByTestId('hn-activated-banner-for-settings')).not.toBeInTheDocument()
    })

    it('should NOT show HnBannerForSettings when user is not a Safe owner', () => {
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(false)

      render(<SecurityLogin />)

      expect(screen.queryByTestId('hn-banner-for-settings')).not.toBeInTheDocument()
      expect(screen.queryByTestId('hn-activated-banner-for-settings')).not.toBeInTheDocument()
    })

    it('should NOT show HnBannerForSettings when feature is disabled', () => {
      mockUseIsHypernativeFeature.mockReturnValue(false)

      render(<SecurityLogin />)

      expect(screen.queryByTestId('hn-banner-for-settings')).not.toBeInTheDocument()
      expect(screen.queryByTestId('hn-activated-banner-for-settings')).not.toBeInTheDocument()
    })

    it('should NOT show HnBannerForSettings when wallet is not connected', () => {
      vi.spyOn(useWalletHook, 'default').mockReturnValue(null)
      // When wallet is not connected, user is not a Safe owner
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(false)

      render(<SecurityLogin />)

      expect(screen.queryByTestId('hn-banner-for-settings')).not.toBeInTheDocument()
      expect(screen.queryByTestId('hn-activated-banner-for-settings')).not.toBeInTheDocument()
    })

    it('should NOT show HnBannerForSettings when balance is insufficient and Safe is not targeted', () => {
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '0.5', items: [] },
        loaded: true,
        loading: false,
      })

      render(<SecurityLogin />)

      expect(screen.queryByTestId('hn-banner-for-settings')).not.toBeInTheDocument()
      expect(screen.queryByTestId('hn-activated-banner-for-settings')).not.toBeInTheDocument()
    })
  })

  describe('when guard check is loading', () => {
    it('should NOT show either banner while guard check is loading', () => {
      mockUseIsHypernativeGuard.mockReturnValue({
        isHypernativeGuard: false,
        loading: true,
      })

      render(<SecurityLogin />)

      expect(screen.queryByTestId('hn-activated-banner-for-settings')).not.toBeInTheDocument()
      expect(screen.queryByTestId('hn-banner-for-settings')).not.toBeInTheDocument()
    })
  })

  describe('Account recovery', () => {
    const safeQuery = { query: { safe: `sep:${faker.finance.ethereumAddress()}` } }

    beforeEach(() => {
      mockUseIsHypernativeGuard.mockReturnValue({ isHypernativeGuard: false, loading: false })
    })

    it('shows the recovery settings on a chain that supports recovery', async () => {
      vi.spyOn(useChainsHooks, 'useHasFeature').mockImplementation((feature) => feature === FEATURES.RECOVERY)

      render(<SecurityLogin />, { routerProps: safeQuery })

      expect(await screen.findByTestId('recovery-settings')).toBeInTheDocument()
    })

    it('hides the recovery settings on a chain without recovery', async () => {
      render(<SecurityLogin />, { routerProps: safeQuery })

      expect(await screen.findByTestId('security-settings')).toBeInTheDocument()
      expect(screen.queryByTestId('recovery-settings')).not.toBeInTheDocument()
    })
  })

  describe('mutual exclusivity', () => {
    it('should never show both banners at the same time', () => {
      // Test with guard active
      mockUseIsHypernativeGuard.mockReturnValue({
        isHypernativeGuard: true,
        loading: false,
      })

      const { rerender } = render(<SecurityLogin />)

      expect(screen.getByTestId('hn-activated-banner-for-settings')).toBeInTheDocument()
      expect(screen.queryByTestId('hn-banner-for-settings')).not.toBeInTheDocument()

      // Test with guard not active
      mockUseIsHypernativeGuard.mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      rerender(<SecurityLogin />)

      expect(screen.queryByTestId('hn-activated-banner-for-settings')).not.toBeInTheDocument()
      expect(screen.getByTestId('hn-banner-for-settings')).toBeInTheDocument()
    })

    it('should show HnActivatedBannerForSettings for targeted Safe with guard active, not HnBannerForSettings', () => {
      mockUseIsHypernativeGuard.mockReturnValue({
        isHypernativeGuard: true,
        loading: false,
      })
      vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: false })

      render(<SecurityLogin />)

      expect(screen.getByTestId('hn-activated-banner-for-settings')).toBeInTheDocument()
      expect(screen.queryByTestId('hn-banner-for-settings')).not.toBeInTheDocument()
    })
  })
})
