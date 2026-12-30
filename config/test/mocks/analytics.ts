/**
 * Reusable mock for @/services/analytics
 *
 * This mock provides common analytics exports including EventType enum
 * that can be used across test files.
 *
 * Usage (from @safe-global/web tests):
 * vi.mock('@/services/analytics', async () => ({
 *   ...(await import('@safe-global/test/mocks/analytics')).createAnalyticsMock(),
 *   ASSETS_EVENTS: { ... },
 * }))
 */

export const EventType = {
  PAGEVIEW: 'pageview',
  CLICK: 'customClick',
  META: 'metadata',
  SAFE_APP: 'safeApp',
  SAFE_CREATED: 'safe_created',
  SAFE_ACTIVATED: 'safe_activated',
  SAFE_OPENED: 'safe_opened',
  WALLET_CONNECTED: 'wallet_connected',
  TX_CREATED: 'tx_created',
  TX_CONFIRMED: 'tx_confirmed',
  TX_EXECUTED: 'tx_executed',
} as const

/**
 * Factory function that creates a fresh analytics mock.
 */
export function createAnalyticsMock() {
  return {
    trackEvent: vi.fn(),
    trackSafeAppEvent: vi.fn(),
    trackMixpanelEvent: vi.fn(),
    EventType,
  }
}
