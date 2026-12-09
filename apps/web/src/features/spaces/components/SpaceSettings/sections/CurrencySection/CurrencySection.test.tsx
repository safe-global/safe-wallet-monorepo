import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { render, screen } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { LOAD_ERROR } from '@safe-global/views/features/spaces/components/SpaceSettings/CurrencySection/CurrencySection'
import CurrencySection from './CurrencySection'

const SPACE_ID = faker.string.uuid()
const mockUseIsAdmin = jest.fn()

jest.mock('../../../../public/hooks/useCurrentSpaceId', () => ({ useCurrentSpaceId: () => SPACE_ID }))
jest.mock('../../../../public/hooks/useSpaceMembers', () => ({ useIsAdmin: () => mockUseIsAdmin() }))
jest.mock('../../../../public/hooks/useSpaceSafes', () => ({
  useSpaceSafes: () => ({ allSafes: [], isLoading: false }),
}))
jest.mock('../../../Dashboard/useWorkspaceTotal', () => ({
  useWorkspaceTotal: () => ({ total: 1234.5, isLoading: false }),
}))

const signedIn = {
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
}

const serveSettings = (response: () => Response) => {
  server.use(
    http.get(`${GATEWAY_URL}/v1/spaces/${SPACE_ID}/settings`, response),
    http.get(`${GATEWAY_URL}/v1/balances/supported-fiat-codes`, () => HttpResponse.json(['USD', 'EUR'])),
  )
}

describe('CurrencySection', () => {
  beforeEach(() => {
    mockUseIsAdmin.mockReturnValue(true)
  })

  it('shows the Workspace currency and today’s total to a member, read only', async () => {
    mockUseIsAdmin.mockReturnValue(false)
    serveSettings(() => HttpResponse.json({ currency: 'EUR' }))

    render(<CurrencySection />, signedIn)

    expect(await screen.findByText('EUR · Euro')).toBeInTheDocument()
    expect(screen.getByText('€1,234.50')).toBeInTheDocument()
    expect(screen.getByText('Only an admin can change the currency.')).toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('lets an admin choose the currency', async () => {
    serveSettings(() => HttpResponse.json({ currency: 'USD' }))

    render(<CurrencySection />, signedIn)

    expect(await screen.findByRole('combobox')).toHaveTextContent('USD · US Dollar')
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('says the currency could not be loaded when the settings request fails', async () => {
    serveSettings(() => HttpResponse.json({ message: 'Server error' }, { status: 500 }))

    render(<CurrencySection />, signedIn)

    expect(await screen.findByText(LOAD_ERROR)).toBeInTheDocument()
  })
})
