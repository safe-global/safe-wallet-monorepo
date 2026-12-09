import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { render, screen, waitFor } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { FEATURES } from '@safe-global/utils/utils/chains'
import CurrencySelect from '@/components/balances/CurrencySelect'
import { WORKSPACE_CURRENCY_HINT } from '@safe-global/views/components/balances/WorkspaceCurrencySelect/WorkspaceCurrencySelect'

const mockUseHasFeature = jest.fn()
jest.mock('@/hooks/useChains', () => ({
  useHasFeature: (feature: FEATURES) => mockUseHasFeature(feature),
}))

const SPACE_ID = faker.string.uuid()

const renderInWorkspace = () =>
  render(<CurrencySelect />, {
    routerProps: { query: { spaceId: SPACE_ID } },
    initialReduxState: {
      auth: {
        sessionExpiresAt: Date.now() + 60_000,
        landingSpaceHint: null,
        isStoreHydrated: true,
        cfSafeSynced: false,
        isOidcLoginPending: false,
        isSessionCheckPending: false,
      },
    },
  })

describe('CurrencySelect in a Workspace', () => {
  beforeEach(() => {
    server.use(http.get(`${GATEWAY_URL}/v1/spaces/${SPACE_ID}/settings`, () => HttpResponse.json({ currency: 'EUR' })))
  })

  it('shows the Workspace currency read only, with who can change it', async () => {
    mockUseHasFeature.mockImplementation((feature) => feature === FEATURES.WORKSPACE_REPORTS)

    renderInWorkspace()

    await waitFor(() => expect(screen.getByTestId('currency-selector')).toHaveTextContent('EUR'))
    expect(screen.getByRole('combobox')).toBeDisabled()
    expect(screen.getByRole('combobox')).toHaveAccessibleDescription(WORKSPACE_CURRENCY_HINT)
  })

  it('shows no read-only Workspace currency while the flag is still loading', async () => {
    mockUseHasFeature.mockReturnValue(undefined)

    renderInWorkspace()

    expect(await screen.findByTestId('currency-selector')).toHaveTextContent('USD')
    expect(screen.getByRole('combobox')).not.toHaveAccessibleDescription(WORKSPACE_CURRENCY_HINT)
  })

  it('stays the user setting while the Workspace reports flag is off', async () => {
    mockUseHasFeature.mockReturnValue(false)

    renderInWorkspace()

    expect(await screen.findByTestId('currency-selector')).toHaveTextContent('USD')
    expect(screen.getByRole('combobox')).toBeEnabled()
  })
})
