import { renderHook } from '@/tests/test-utils'
import { useBannerVisibility, MIN_BALANCE_USD } from '../useBannerVisibility'
import { BannerType } from '../useBannerStorage'
import * as useBannerStorageHook from '../useBannerStorage'
import * as useWalletHook from '@/hooks/wallets/useWallet'
import * as useIsSafeOwnerHook from '@/hooks/useIsSafeOwner'
import * as useVisibleBalancesHook from '@/hooks/useVisibleBalances'
import * as useIsHypernativeGuardHook from '../useIsHypernativeGuard'
import * as useIsHypernativeFeatureHook from '../useIsHypernativeFeature'
import * as useIsOutreachSafeHook from '@/features/targeted-features/public/hooks/useIsOutreachSafe'
import { HYPERNATIVE_OUTREACH_ID, HYPERNATIVE_ALLOWLIST_OUTREACH_ID } from '../../../constants'
import { connectedWalletBuilder } from '@/tests/builders/wallet'

describe('useBannerVisibility', () => {
  const mockWallet = connectedWalletBuilder().build()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: false, loading: false })
  })

  describe('when useBannerStorage returns false', () => {
    it('should return showBanner: false, loading: false', () => {
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(false)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '2000000', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: false,
        loading: false,
      })
    })
  })

  describe('when wallet is not connected', () => {
    it('should return showBanner: false, loading: false', () => {
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(null)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '2000000', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: false,
        loading: false,
      })
    })
  })

  describe('when wallet is not a Safe owner', () => {
    it('should return showBanner: false, loading: false', () => {
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(false)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '2000000', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: false,
        loading: false,
      })
    })
  })

  describe('when Safe balance is <= MIN_BALANCE_USD', () => {
    it('should return showBanner: false, loading: false when balance equals MIN_BALANCE_USD', () => {
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: MIN_BALANCE_USD.toString(), items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: false,
        loading: false,
      })
    })

    it('should return showBanner: false, loading: false when balance is less than MIN_BALANCE_USD', () => {
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '500000', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: false,
        loading: false,
      })
    })

    it('should return showBanner: false, loading: false when fiatTotal is empty string', () => {
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: false,
        loading: false,
      })
    })
  })

  describe('when outreach targeting is loading', () => {
    it('should return loading: true and hide banners until targeting resolves', () => {
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '2000000', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })
      vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: false, loading: true })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: false,
        loading: true,
      })
    })
  })

  describe('when HypernativeGuard is present', () => {
    it('should return showBanner: false, loading: false', () => {
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '2000000', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: true,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: false,
        loading: false,
      })
    })
  })

  describe('when all conditions are met', () => {
    it('should return showBanner: true, loading: false', () => {
      vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '2000000', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: true,
        loading: false,
      })
    })
  })

  describe('loading states', () => {
    it('should return loading: true when balances are loading', () => {
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '2000000', items: [] },
        loaded: false,
        loading: true,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: false,
        loading: true,
      })
    })

    it('should return loading: true when guard check is loading', () => {
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '2000000', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: true,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: false,
        loading: true,
      })
    })

    it('should return loading: true when both balances and guard check are loading', () => {
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '2000000', items: [] },
        loaded: false,
        loading: true,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: true,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: false,
        loading: true,
      })
    })
  })

  describe('BannerType handling', () => {
    it('should work with BannerType.Promo', () => {
      vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '2000000', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current.showBanner).toBe(true)
      expect(useBannerStorageHook.useBannerStorage).toHaveBeenCalledWith(BannerType.Promo)
    })

    it('should work with BannerType.Pending', () => {
      vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '2000000', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Pending))

      expect(result.current.showBanner).toBe(true)
      expect(useBannerStorageHook.useBannerStorage).toHaveBeenCalledWith(BannerType.Pending)
    })
  })

  describe('edge cases', () => {
    it('should handle balance exactly above MIN_BALANCE_USD', () => {
      vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: (MIN_BALANCE_USD + 1).toString(), items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: true,
        loading: false,
      })
    })

    it('should handle very large balance values', () => {
      vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '1000000000', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: true,
        loading: false,
      })
    })

    it('should handle invalid fiatTotal string gracefully', () => {
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: 'invalid', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      // Number('invalid') returns NaN, which is falsy, so balance check fails
      expect(result.current).toEqual({
        showBanner: false,
        loading: false,
      })
    })

    it('should handle zero balance', () => {
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '0', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: false,
        loading: false,
      })
    })

    it('should handle negative balance string (should default to 0)', () => {
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '-100', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: false,
        loading: false,
      })
    })
  })

  describe('multiple condition failures', () => {
    it('should return false when multiple conditions fail', () => {
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(false)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(null)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(false)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '500000', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: true,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current).toEqual({
        showBanner: false,
        loading: false,
      })
    })

    it('should return false when all conditions fail except one', () => {
      vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '0', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      // Only balance check fails
      expect(result.current).toEqual({
        showBanner: false,
        loading: false,
      })
    })
  })

  describe('helper function behavior', () => {
    it('should correctly evaluate all conditions together', () => {
      // Test that the helper function correctly combines all conditions
      vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: '2000000', items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      expect(result.current.showBanner).toBe(true)
      expect(result.current.loading).toBe(false)
    })

    it('should handle balance threshold boundary correctly', () => {
      // Test balance exactly at threshold (should fail)
      vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
      vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
      vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
      vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
        balances: { fiatTotal: MIN_BALANCE_USD.toString(), items: [] },
        loaded: true,
        loading: false,
      })
      vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
        isHypernativeGuard: false,
        loading: false,
      })

      const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

      // Balance equals threshold, should fail (> not >=)
      expect(result.current.showBanner).toBe(false)
    })
  })

  describe('BannerType.TxReportButton', () => {
    describe('when banner conditions are met', () => {
      it('should show button when all banner conditions pass and no guard', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '2000000', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })

        const { result } = renderHook(() => useBannerVisibility(BannerType.TxReportButton))

        expect(result.current).toEqual({
          showBanner: true,
          loading: false,
        })
      })
    })

    describe('when guard is installed', () => {
      it('should show button when guard is installed AND isEnabled AND isSafeOwner', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: true,
          loading: false,
        })

        const { result } = renderHook(() => useBannerVisibility(BannerType.TxReportButton))

        expect(result.current).toEqual({
          showBanner: true,
          loading: false,
        })
      })

      it('should show button when guard is installed and banner conditions are also met', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '2000000', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: true,
          loading: false,
        })

        const { result } = renderHook(() => useBannerVisibility(BannerType.TxReportButton))

        expect(result.current).toEqual({
          showBanner: true,
          loading: false,
        })
      })

      it('should NOT show button when guard is installed but feature is disabled', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(false)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '2000000', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: true,
          loading: false,
        })

        const { result } = renderHook(() => useBannerVisibility(BannerType.TxReportButton))

        expect(result.current).toEqual({
          showBanner: false,
          loading: false,
        })
      })

      it('should NOT show button when guard is installed but user is not an owner', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(false)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '2000000', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: true,
          loading: false,
        })

        const { result } = renderHook(() => useBannerVisibility(BannerType.TxReportButton))

        expect(result.current).toEqual({
          showBanner: false,
          loading: false,
        })
      })
    })

    describe('when neither banner conditions nor guard are present', () => {
      it('should not show button when user is not an owner and no guard', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(false)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '2000000', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })

        const { result } = renderHook(() => useBannerVisibility(BannerType.TxReportButton))

        expect(result.current).toEqual({
          showBanner: false,
          loading: false,
        })
      })

      it('should not show button when balance is insufficient and no guard', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0.5', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })

        const { result } = renderHook(() => useBannerVisibility(BannerType.TxReportButton))

        expect(result.current).toEqual({
          showBanner: false,
          loading: false,
        })
      })

      it('should not show button when feature is disabled and no guard', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(false)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '2000000', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })

        const { result } = renderHook(() => useBannerVisibility(BannerType.TxReportButton))

        expect(result.current).toEqual({
          showBanner: false,
          loading: false,
        })
      })
    })

    describe('loading states', () => {
      it('should return loading: true when balances are loading', () => {
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '2000000', items: [] },
          loaded: false,
          loading: true,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })

        const { result } = renderHook(() => useBannerVisibility(BannerType.TxReportButton))

        expect(result.current).toEqual({
          showBanner: false,
          loading: true,
        })
      })

      it('should return loading: true when guard check is loading', () => {
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '2000000', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: true,
        })

        const { result } = renderHook(() => useBannerVisibility(BannerType.TxReportButton))

        expect(result.current).toEqual({
          showBanner: false,
          loading: true,
        })
      })
    })
  })

  describe('targeted Safe functionality', () => {
    describe('when Safe is in targeted list', () => {
      it('should show banner for Promo type when Safe is targeted, even with insufficient balance', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0.5', items: [] }, // Insufficient balance
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: false }) // Safe is targeted

        const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

        expect(result.current).toEqual({
          showBanner: true,
          loading: false,
        })
      })

      it('should show banner when Safe is targeted and has 0 balance (no assets)', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: {
            fiatTotal: '0',
            items: [], // No assets (all items filtered out when balance is '0')
          },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: false }) // Safe is targeted

        const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

        expect(result.current).toEqual({
          showBanner: true,
          loading: false,
        })

        expect(useIsOutreachSafeHook.useIsOutreachSafe).toHaveBeenCalledWith(HYPERNATIVE_OUTREACH_ID, { skip: false })
      })

      it('should show banner for NoBalanceCheck type when Safe is targeted', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: false })

        const { result } = renderHook(() => useBannerVisibility(BannerType.NoBalanceCheck))

        expect(result.current).toEqual({
          showBanner: true,
          loading: false,
        })
      })

      it('should show banner for Settings type when Safe is targeted', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0.5', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: false })

        const { result } = renderHook(() => useBannerVisibility(BannerType.Settings))

        expect(result.current).toEqual({
          showBanner: true,
          loading: false,
        })
      })

      it('should NOT show banner if user is not a Safe owner, even when Safe is targeted', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(false) // Not an owner
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '2000000', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: false }) // Safe is targeted

        const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

        expect(result.current).toEqual({
          showBanner: false,
          loading: false,
        })
      })

      it('should NOT show banner if HypernativeGuard is installed, even when Safe is targeted', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0.5', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: true, // Guard installed
          loading: false,
        })
        vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: false }) // Safe is targeted

        const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

        expect(result.current).toEqual({
          showBanner: false,
          loading: false,
        })
      })

      it('should NOT show banner if feature is disabled, even when Safe is targeted', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(false)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0.5', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: false }) // Safe is targeted

        const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

        expect(result.current).toEqual({
          showBanner: false,
          loading: false,
        })
      })

      it('should NOT show banner if banner storage returns false, even when Safe is targeted', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(false) // Banner dismissed/completed
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0.5', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: false }) // Safe is targeted

        const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

        expect(result.current).toEqual({
          showBanner: false,
          loading: false,
        })
      })
    })

    describe('when Safe is NOT in targeted list', () => {
      it('should NOT show banner when Safe is not targeted and balance is insufficient', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0.5', items: [] }, // Insufficient balance
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: false, loading: false }) // Safe is NOT targeted

        const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

        expect(result.current).toEqual({
          showBanner: false,
          loading: false,
        })
      })

      it('should show banner when Safe is not targeted but balance is sufficient', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '2000000', items: [] }, // Sufficient balance
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: false, loading: false }) // Safe is NOT targeted

        const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

        expect(result.current).toEqual({
          showBanner: true,
          loading: false,
        })
      })
    })

    describe('targeting API error handling', () => {
      it('should NOT show banner when targeting API returns error, even if Safe would be targeted', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0.5', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        // API error - returns false (useIsOutreachSafe handles errors gracefully)
        vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: false, loading: false })

        const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

        expect(result.current).toEqual({
          showBanner: false,
          loading: false,
        })
      })

      it('should NOT show banner when targeting API times out, even if Safe would be targeted', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0.5', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        // Timeout - returns false
        vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: false, loading: false })

        const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

        expect(result.current).toEqual({
          showBanner: false,
          loading: false,
        })
      })
    })

    describe('campaign-specific targeting', () => {
      it('should use correct outreach ID (3) for Hypernative campaign', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0.5', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        const useIsOutreachSafeSpy = vi
          .spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe')
          .mockReturnValue({ isTargeted: true, loading: false })

        renderHook(() => useBannerVisibility(BannerType.Promo))

        expect(useIsOutreachSafeSpy).toHaveBeenNthCalledWith(1, HYPERNATIVE_OUTREACH_ID, { skip: false })
        expect(useIsOutreachSafeSpy).toHaveBeenNthCalledWith(2, HYPERNATIVE_ALLOWLIST_OUTREACH_ID, { skip: true })
      })

      it('should NOT show banner for previous campaigns (different outreachId)', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0.5', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        // Previous campaign (outreachId: 2) - should not affect Hypernative banners
        vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: false, loading: false })

        const { result } = renderHook(() => useBannerVisibility(BannerType.Promo))

        expect(result.current).toEqual({
          showBanner: false,
          loading: false,
        })
      })
    })

    describe('outreach probes when the Hypernative feature is disabled', () => {
      const mockBaseline = () => {
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '2000000', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        return vi
          .spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe')
          .mockReturnValue({ isTargeted: false, loading: false })
      }

      it('skips both probes for Promo when the feature is disabled', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(false)
        const useIsOutreachSafeSpy = mockBaseline()

        renderHook(() => useBannerVisibility(BannerType.Promo))

        expect(useIsOutreachSafeSpy).toHaveBeenNthCalledWith(1, HYPERNATIVE_OUTREACH_ID, { skip: true })
        expect(useIsOutreachSafeSpy).toHaveBeenNthCalledWith(2, HYPERNATIVE_ALLOWLIST_OUTREACH_ID, { skip: true })
      })

      it('skips both probes for TxReportButton when the feature is disabled', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(false)
        const useIsOutreachSafeSpy = mockBaseline()

        renderHook(() => useBannerVisibility(BannerType.TxReportButton))

        expect(useIsOutreachSafeSpy).toHaveBeenNthCalledWith(1, HYPERNATIVE_OUTREACH_ID, { skip: true })
        expect(useIsOutreachSafeSpy).toHaveBeenNthCalledWith(2, HYPERNATIVE_ALLOWLIST_OUTREACH_ID, { skip: true })
      })

      it('still probes the banner-relevant outreach when the feature is enabled', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        const useIsOutreachSafeSpy = mockBaseline()

        renderHook(() => useBannerVisibility(BannerType.Promo))

        expect(useIsOutreachSafeSpy).toHaveBeenNthCalledWith(1, HYPERNATIVE_OUTREACH_ID, { skip: false })
        expect(useIsOutreachSafeSpy).toHaveBeenNthCalledWith(2, HYPERNATIVE_ALLOWLIST_OUTREACH_ID, { skip: true })
      })
    })

    describe('TxReportButton with targeted Safe', () => {
      it('should show button when Safe is targeted, even with insufficient balance and no guard', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0.5', items: [] }, // Insufficient balance
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: false }) // Safe is targeted

        const { result } = renderHook(() => useBannerVisibility(BannerType.TxReportButton))

        expect(result.current).toEqual({
          showBanner: true,
          loading: false,
        })
      })

      it('should show button when Safe is targeted and guard is also installed', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0.5', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: true,
          loading: false,
        })
        vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: false }) // Safe is targeted

        const { result } = renderHook(() => useBannerVisibility(BannerType.TxReportButton))

        expect(result.current).toEqual({
          showBanner: true,
          loading: false,
        })
      })

      it('should show button when Safe is allowlisted even if promo targeting fails', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0.5', items: [] },
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        const useIsOutreachSafeSpy = vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe')
        useIsOutreachSafeSpy.mockImplementation((outreachId, opts) => {
          if (outreachId === HYPERNATIVE_OUTREACH_ID) {
            expect(opts).toEqual({ skip: true })
            return { isTargeted: false, loading: false }
          }
          if (outreachId === HYPERNATIVE_ALLOWLIST_OUTREACH_ID) {
            expect(opts).toEqual({ skip: false })
            return { isTargeted: true, loading: false }
          }
          return { isTargeted: false, loading: false }
        })

        const { result } = renderHook(() => useBannerVisibility(BannerType.TxReportButton))

        expect(result.current).toEqual({
          showBanner: true,
          loading: false,
        })
        expect(useIsOutreachSafeSpy).toHaveBeenNthCalledWith(1, HYPERNATIVE_OUTREACH_ID, { skip: true })
        expect(useIsOutreachSafeSpy).toHaveBeenNthCalledWith(2, HYPERNATIVE_ALLOWLIST_OUTREACH_ID, { skip: false })
      })

      it('should NOT show button when Safe is not targeted, balance is insufficient, and no guard', () => {
        vi.spyOn(useIsHypernativeFeatureHook, 'useIsHypernativeFeature').mockReturnValue(true)
        vi.spyOn(useBannerStorageHook, 'useBannerStorage').mockReturnValue(true)
        vi.spyOn(useWalletHook, 'default').mockReturnValue(mockWallet)
        vi.spyOn(useIsSafeOwnerHook, 'default').mockReturnValue(true)
        vi.spyOn(useVisibleBalancesHook, 'useVisibleBalances').mockReturnValue({
          balances: { fiatTotal: '0.5', items: [] }, // Insufficient balance
          loaded: true,
          loading: false,
        })
        vi.spyOn(useIsHypernativeGuardHook, 'useIsHypernativeGuard').mockReturnValue({
          isHypernativeGuard: false,
          loading: false,
        })
        vi.spyOn(useIsOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: false, loading: false }) // Safe is NOT targeted

        const { result } = renderHook(() => useBannerVisibility(BannerType.TxReportButton))

        expect(result.current).toEqual({
          showBanner: false,
          loading: false,
        })
      })
    })
  })
})
