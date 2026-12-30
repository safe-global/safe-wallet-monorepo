import { act, fireEvent, render } from '@/tests/test-utils'
import { initialState } from '@/store/settingsSlice'
import { SafeAppsSigningMethod } from '.'

vi.mock('@/services/analytics', () => ({
  trackEvent: vi.fn(),
}))
vi.mock('@/services/analytics/events/settings', async () => ({
  ...(await vi.importActual('@/services/analytics/events/settings')),
  SETTINGS_EVENTS: {
    SAFE_APPS: {
      CHANGE_SIGNING_METHOD: { action: 'Safe apps signing method changed', category: 'settings' },
    },
  },
}))

describe('SafeAppsSigningMethod', () => {
  it('Toggle on-chain signing', async () => {
    const result = render(<SafeAppsSigningMethod />, {
      initialReduxState: {
        settings: {
          ...initialState,
          signing: {
            onChainSigning: false,
            blindSigning: false,
          },
        },
      },
    })

    const checkbox = result.getByRole('checkbox')
    expect(checkbox).not.toBeChecked()

    act(() => fireEvent.click(checkbox))

    expect(checkbox).toBeChecked()

    act(() => fireEvent.click(checkbox))

    expect(checkbox).not.toBeChecked()
  })
})
