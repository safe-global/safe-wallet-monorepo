import { renderHook } from '@/tests/test-utils'
import { faker } from '@faker-js/faker'
import useMixpanel from '../useMixpanel'
import * as mixpanelModule from '../mixpanel'
import * as useHasFeatureHook from '@/hooks/useChains'
import * as useSafeAddressHook from '@/hooks/useSafeAddress'
import * as useWalletHook from '@/hooks/wallets/useWallet'
import * as useIsSpaceRouteHook from '@/hooks/useIsSpaceRoute'
import * as useMixpanelUserPropertiesHook from '../useMixpanelUserProperties'
import * as useChainHook from '@/hooks/useChains'
import * as useSafeInfoHook from '@/hooks/useSafeInfo'
import * as useCurrentSpaceIdHook from '@/features/spaces/public/hooks/useCurrentSpaceId'
import { CookieAndTermType, cookiesAndTermsSlice, cookiesAndTermsInitialState } from '@/store/cookiesAndTermsSlice'
import { DeviceType } from '../types'
import { MixpanelUserProperty } from '../mixpanel-events'
import { version } from '@/markdown/terms/version'
import type { RootState } from '@/store'

// Mock mixpanel-browser
vi.mock('mixpanel-browser', () => ({
  init: vi.fn(),
  register: vi.fn(),
  opt_in_tracking: vi.fn(),
  opt_out_tracking: vi.fn(),
  identify: vi.fn(),
  people: {
    set: vi.fn(),
  },
  track: vi.fn(),
}))

// Mock hooks
vi.mock('@/hooks/useChains', () => ({
  useHasFeature: vi.fn(),
  useChain: vi.fn(),
}))

vi.mock('@/hooks/useSafeAddress', () => ({
  default: vi.fn(),
}))

vi.mock('@/hooks/wallets/useWallet', () => ({
  default: vi.fn(),
}))

vi.mock('@/hooks/useIsSpaceRoute', () => ({
  useIsSpaceRoute: vi.fn(),
}))

vi.mock('../useMixpanelUserProperties', () => ({
  useMixpanelUserProperties: vi.fn(),
}))

vi.mock('@/hooks/useSafeInfo', () => ({
  default: vi.fn(),
}))

vi.mock('@/features/spaces/public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: vi.fn(),
}))

const mockUseSpacePlanState = vi.fn<
  (...args: [string | null]) => { status: string; tier: string; role: string } | null
>(() => null)
vi.mock('@/features/spaces/public/hooks/useSpacePlanState', () => ({
  useSpacePlanState: (id: string | null) => mockUseSpacePlanState(id),
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/auth', () => ({
  useAuthGetMeV1Query: vi.fn(() => ({ data: undefined })),
}))

describe('useMixpanel', () => {
  const mockSafeAddress = faker.finance.ethereumAddress()
  const mockWalletAddress = faker.finance.ethereumAddress()
  const mockChainName = 'Ethereum'
  const mockChainId = '1'

  beforeEach(() => {
    vi.clearAllMocks()

    // Default mock implementations
    vi.spyOn(useHasFeatureHook, 'useHasFeature').mockReturnValue(true)
    vi.spyOn(useSafeAddressHook, 'default').mockReturnValue(mockSafeAddress)
    vi.spyOn(useWalletHook, 'default').mockReturnValue({
      address: mockWalletAddress,
      label: 'Test Wallet',
      chainId: mockChainId,
    } as any)
    vi.spyOn(useIsSpaceRouteHook, 'useIsSpaceRoute').mockReturnValue(false)
    vi.spyOn(useMixpanelUserPropertiesHook, 'useMixpanelUserProperties').mockReturnValue({
      properties: {
        [MixpanelUserProperty.SAFE_ADDRESS]: mockSafeAddress,
      },
      networks: [mockChainName],
    })
    vi.spyOn(useSafeInfoHook, 'default').mockReturnValue({
      safe: {
        chainId: mockChainId,
      },
    } as any)
    vi.spyOn(useChainHook, 'useChain').mockReturnValue({
      chainName: mockChainName,
      chainId: mockChainId,
    } as any)
    vi.spyOn(useCurrentSpaceIdHook, 'useCurrentSpaceId').mockReturnValue('42')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should initialize mixpanel when feature is enabled', () => {
    vi.spyOn(mixpanelModule, 'mixpanelInit')
    const initialReduxState: Partial<RootState> = {
      [cookiesAndTermsSlice.name]: {
        ...cookiesAndTermsInitialState,
        [CookieAndTermType.ANALYTICS]: true,
        termsVersion: version,
      },
    }

    renderHook(() => useMixpanel(), { initialReduxState })

    expect(mixpanelModule.mixpanelInit).toHaveBeenCalledTimes(1)
  })

  it('should not initialize mixpanel when feature is disabled', () => {
    vi.spyOn(useHasFeatureHook, 'useHasFeature').mockReturnValue(false)
    vi.spyOn(mixpanelModule, 'mixpanelInit')
    const initialReduxState: Partial<RootState> = {
      [cookiesAndTermsSlice.name]: {
        ...cookiesAndTermsInitialState,
        [CookieAndTermType.ANALYTICS]: true,
        termsVersion: version,
      },
    }

    renderHook(() => useMixpanel(), { initialReduxState })

    expect(mixpanelModule.mixpanelInit).not.toHaveBeenCalled()
  })

  it('should opt in tracking when analytics is enabled', () => {
    vi.spyOn(mixpanelModule, 'mixpanelOptInTracking')
    const initialReduxState: Partial<RootState> = {
      [cookiesAndTermsSlice.name]: {
        ...cookiesAndTermsInitialState,
        [CookieAndTermType.ANALYTICS]: true,
        termsVersion: version,
      },
    }

    renderHook(() => useMixpanel(), { initialReduxState })

    expect(mixpanelModule.mixpanelOptInTracking).toHaveBeenCalled()
  })

  it('should opt out tracking when analytics is disabled', () => {
    vi.spyOn(mixpanelModule, 'mixpanelOptOutTracking')
    const initialReduxState: Partial<RootState> = {
      [cookiesAndTermsSlice.name]: {
        ...cookiesAndTermsInitialState,
        [CookieAndTermType.ANALYTICS]: false,
        termsVersion: version,
      },
    }

    renderHook(() => useMixpanel(), { initialReduxState })

    expect(mixpanelModule.mixpanelOptOutTracking).toHaveBeenCalled()
  })

  const getDefaultInitialReduxState = (): Partial<RootState> => ({
    [cookiesAndTermsSlice.name]: {
      ...cookiesAndTermsInitialState,
      [CookieAndTermType.ANALYTICS]: true,
      termsVersion: version,
    },
  })

  it('should set blockchain network when chain is available', () => {
    vi.spyOn(mixpanelModule, 'mixpanelSetBlockchainNetwork')

    renderHook(() => useMixpanel(), { initialReduxState: getDefaultInitialReduxState() })

    expect(mixpanelModule.mixpanelSetBlockchainNetwork).toHaveBeenCalledWith(mockChainName)
  })

  it('should clear the blockchain network when no chain is active', () => {
    vi.spyOn(useChainHook, 'useChain').mockReturnValue(undefined)
    vi.spyOn(mixpanelModule, 'mixpanelSetBlockchainNetwork')

    renderHook(() => useMixpanel(), { initialReduxState: getDefaultInitialReduxState() })

    // Space routes have no active Safe; leaving the previous Safe's network registered
    // would attach it to every workspace event.
    expect(mixpanelModule.mixpanelSetBlockchainNetwork).toHaveBeenCalledWith('')
  })

  it('should set device type', () => {
    vi.spyOn(mixpanelModule, 'mixpanelSetDeviceType')

    renderHook(() => useMixpanel(), { initialReduxState: getDefaultInitialReduxState() })

    expect(mixpanelModule.mixpanelSetDeviceType).toHaveBeenCalledWith(DeviceType.DESKTOP)
  })

  it('should set safe address', () => {
    vi.spyOn(mixpanelModule, 'mixpanelSetSafeAddress')

    renderHook(() => useMixpanel(), { initialReduxState: getDefaultInitialReduxState() })

    expect(mixpanelModule.mixpanelSetSafeAddress).toHaveBeenCalledWith(mockSafeAddress)
  })

  it('should identify user when safe address exists and not on space route', () => {
    vi.spyOn(mixpanelModule, 'mixpanelIdentify')

    renderHook(() => useMixpanel(), { initialReduxState: getDefaultInitialReduxState() })

    expect(mixpanelModule.mixpanelIdentify).toHaveBeenCalledWith(mockSafeAddress)
  })

  it('should identify the connected wallet when on space route', () => {
    vi.spyOn(useIsSpaceRouteHook, 'useIsSpaceRoute').mockReturnValue(true)
    vi.spyOn(mixpanelModule, 'mixpanelIdentify')

    renderHook(() => useMixpanel(), { initialReduxState: getDefaultInitialReduxState() })

    expect(mixpanelModule.mixpanelIdentify).toHaveBeenCalledWith(mockWalletAddress)
  })

  it('should set wallet properties when wallet is connected', () => {
    vi.spyOn(mixpanelModule, 'mixpanelSetUserProperties')
    vi.spyOn(mixpanelModule, 'mixpanelSetEOAWalletLabel')
    vi.spyOn(mixpanelModule, 'mixpanelSetEOAWalletAddress')
    vi.spyOn(mixpanelModule, 'mixpanelSetEOAWalletNetwork')

    renderHook(() => useMixpanel(), { initialReduxState: getDefaultInitialReduxState() })

    expect(mixpanelModule.mixpanelSetUserProperties).toHaveBeenCalledWith({
      [MixpanelUserProperty.WALLET_LABEL]: 'Test Wallet',
      [MixpanelUserProperty.WALLET_ADDRESS]: mockWalletAddress,
    })
    expect(mixpanelModule.mixpanelSetEOAWalletLabel).toHaveBeenCalledWith('Test Wallet')
    expect(mixpanelModule.mixpanelSetEOAWalletAddress).toHaveBeenCalledWith(mockWalletAddress)
    expect(mixpanelModule.mixpanelSetEOAWalletNetwork).toHaveBeenCalledWith(mockChainName)
  })

  it('should clear wallet properties when wallet is not connected', () => {
    vi.spyOn(useWalletHook, 'default').mockReturnValue(null)
    vi.spyOn(mixpanelModule, 'mixpanelSetEOAWalletLabel')
    vi.spyOn(mixpanelModule, 'mixpanelSetEOAWalletAddress')
    vi.spyOn(mixpanelModule, 'mixpanelSetEOAWalletNetwork')

    renderHook(() => useMixpanel(), { initialReduxState: getDefaultInitialReduxState() })

    expect(mixpanelModule.mixpanelSetEOAWalletLabel).toHaveBeenCalledWith('')
    expect(mixpanelModule.mixpanelSetEOAWalletAddress).toHaveBeenCalledWith('')
    expect(mixpanelModule.mixpanelSetEOAWalletNetwork).toHaveBeenCalledWith('')
  })

  it('should set user properties from useMixpanelUserProperties', () => {
    const mockUserProperties = {
      properties: {
        [MixpanelUserProperty.SAFE_ADDRESS]: mockSafeAddress,
        [MixpanelUserProperty.SAFE_VERSION]: '1.3.0',
      },
      networks: [mockChainName],
    }
    vi.spyOn(useMixpanelUserPropertiesHook, 'useMixpanelUserProperties').mockReturnValue(mockUserProperties)
    vi.spyOn(mixpanelModule, 'mixpanelSetUserProperties')

    renderHook(() => useMixpanel(), { initialReduxState: getDefaultInitialReduxState() })

    expect(mixpanelModule.mixpanelSetUserProperties).toHaveBeenCalledWith(mockUserProperties.properties)
  })

  it('should not set user properties when useMixpanelUserProperties returns null', () => {
    vi.spyOn(useMixpanelUserPropertiesHook, 'useMixpanelUserProperties').mockReturnValue(null)
    vi.spyOn(mixpanelModule, 'mixpanelSetUserProperties')

    renderHook(() => useMixpanel(), { initialReduxState: getDefaultInitialReduxState() })

    // Should only be called for wallet properties, not user properties
    expect(mixpanelModule.mixpanelSetUserProperties).toHaveBeenCalledTimes(1)
  })

  it('stamps the plan state of the Workspace on every event, and clears it outside one', () => {
    vi.spyOn(mixpanelModule, 'mixpanelSetPlanState')
    vi.spyOn(useIsSpaceRouteHook, 'useIsSpaceRoute').mockReturnValue(true)
    mockUseSpacePlanState.mockReturnValue({ status: 'free_access', tier: 'business', role: 'admin' })

    renderHook(() => useMixpanel(), { initialReduxState: getDefaultInitialReduxState() })
    expect(mockUseSpacePlanState).toHaveBeenCalledWith('42')
    expect(mixpanelModule.mixpanelSetPlanState).toHaveBeenCalledWith('free_access', 'business', 'admin')

    mockUseSpacePlanState.mockReturnValue(null)
    renderHook(() => useMixpanel(), { initialReduxState: getDefaultInitialReduxState() })
    expect(mixpanelModule.mixpanelSetPlanState).toHaveBeenLastCalledWith('', '', '')
  })
})
