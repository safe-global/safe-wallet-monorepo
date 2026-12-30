// Mock constants before any imports
vi.mock('@/config/constants', async () => ({
  ...(await vi.importActual('@/config/constants')),
  PROD_MIXPANEL_TOKEN: 'prod-token',
  STAGING_MIXPANEL_TOKEN: 'staging-token',
  MIXPANEL_TOKEN: 'staging-token',
  IS_PRODUCTION: false,
}))

import { trackEvent, trackMixpanelEvent } from '../index'
import { MixpanelEvent } from '@/services/analytics/mixpanel-events'
import { mixpanelInit, mixpanelTrack, mixpanelSetSafeAddress } from '../mixpanel'
import { APP_VERSION } from '@/config/version'

// Mock GTM
vi.mock('../gtm', () => ({
  gtmTrack: vi.fn(),
  gtmTrackSafeApp: vi.fn(),
}))

// Mock mixpanel-browser
vi.mock('mixpanel-browser', () => ({
  default: {
    init: vi.fn(),
    track: vi.fn(),
    identify: vi.fn(),
    register: vi.fn(),
    reset: vi.fn(),
    opt_in_tracking: vi.fn(),
    opt_out_tracking: vi.fn(),
    has_opted_in_tracking: vi.fn().mockReturnValue(true),
    people: {
      set: vi.fn(),
      set_once: vi.fn(),
      increment: vi.fn(),
      append: vi.fn(),
      union: vi.fn(),
    },
  },
}))

const { default: mockMixpanel } = await import('mixpanel-browser')
const mockGtm = await import('../gtm')

describe('Mixpanel Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Mixpanel initialization', () => {
    it('should initialize Mixpanel with correct configuration', () => {
      mixpanelInit()

      expect(mockMixpanel.init).toHaveBeenCalledWith('staging-token', {
        debug: true, // IS_PRODUCTION is false in tests
        persistence: 'localStorage',
        autocapture: false,
        batch_requests: true,
        ip: false,
        opt_out_tracking_by_default: true,
        api_host: 'https://api-eu.mixpanel.com',
      })

      // Should register initial params
      expect(mockMixpanel.register).toHaveBeenCalledWith({
        'App Version': APP_VERSION,
        'Device Type': 'desktop',
      })
    })
  })

  describe('Event tracking', () => {
    it('should track events with Mixpanel when initialized', () => {
      mixpanelInit()

      mixpanelTrack(MixpanelEvent.SAFE_APP_LAUNCHED, {
        'Safe App Name': 'Test App',
        'Custom Property': 'value',
      })

      expect(mockMixpanel.track).toHaveBeenCalledWith(
        'Safe App Launched',
        expect.objectContaining({
          'Safe App Name': 'Test App',
          'Custom Property': 'value',
        }),
      )
    })
  })

  describe('Safe address handling', () => {
    it('should set safe address without removing 0x prefix', () => {
      mixpanelInit()

      const testAddress = '0x1234567890abcdef1234567890abcdef12345678'
      mixpanelSetSafeAddress(testAddress)

      expect(mockMixpanel.register).toHaveBeenCalledWith({
        'Safe Address': testAddress,
      })
    })

    it('should handle safe address without 0x prefix', () => {
      mixpanelInit()

      const testAddress = '1234567890abcdef1234567890abcdef12345678'
      mixpanelSetSafeAddress(testAddress)

      expect(mockMixpanel.register).toHaveBeenCalledWith({
        'Safe Address': testAddress,
      })
    })
  })

  describe('Separate tracking', () => {
    it('should track with GA only when using trackEvent', () => {
      mixpanelInit()

      const eventData = {
        category: 'test',
        action: 'click',
      }

      trackEvent(eventData)

      // Should NOT call Mixpanel track (only GA)
      expect(mockMixpanel.track).not.toHaveBeenCalled()
    })

    it('should track with Mixpanel only when using trackMixpanelEvent', () => {
      mixpanelInit()

      trackMixpanelEvent(MixpanelEvent.SAFE_APP_LAUNCHED, {
        'Safe App Name': 'Test App',
        'Safe App Version': '1.0.0',
      })

      // Should call Mixpanel track
      expect(mockMixpanel.track).toHaveBeenCalledWith(
        'Safe App Launched',
        expect.objectContaining({
          'Safe App Name': 'Test App',
          'Safe App Version': '1.0.0',
        }),
      )

      // Should NOT call GA track
      expect(mockGtm.gtmTrack).not.toHaveBeenCalled()
    })
  })
})
