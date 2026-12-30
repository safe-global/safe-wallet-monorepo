import { render, screen } from '@testing-library/react'
import type OidcSignInOptionsComponent from '../OidcSignInOptions'
import { FEATURES } from '@safe-global/utils/utils/chains'

vi.mock('../../../components/GoogleSignInButton', () => ({
  default: () => <button data-testid="google-login-btn">Continue with Google</button>,
}))
vi.mock('../../../components/EmailSignInButton', () => ({
  default: () => <button data-testid="email-login-btn">Continue with email</button>,
}))

// dynamic() keeps the first loaded component, so each test loads the wrapper in a fresh registry.
const loadWithOidcFlag = async (enabled: boolean | undefined): Promise<typeof OidcSignInOptionsComponent> => {
  vi.resetModules()
  const useChains = await import('@/hooks/useChains')
  vi.spyOn(useChains, 'useHasFeature').mockImplementation((feature) =>
    feature === FEATURES.OIDC_AUTH ? enabled : false,
  )
  return (await import('../OidcSignInOptions')).default
}

describe('OidcSignInOptions', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each([false, undefined])('renders nothing while the OIDC flag is %s', async (enabled) => {
    const OidcSignInOptions = await loadWithOidcFlag(enabled)

    const { container } = render(<OidcSignInOptions />)

    expect(container).toBeEmptyDOMElement()
  })

  it.each(['first', 'second'])(
    'shows no divider while the chunk loads, then the divider and both buttons (%s mount)',
    async () => {
      const OidcSignInOptions = await loadWithOidcFlag(true)

      render(<OidcSignInOptions />)

      expect(screen.queryByText('OR')).not.toBeInTheDocument()
      expect(await screen.findByText('OR')).toBeInTheDocument()
      expect(screen.getByTestId('google-login-btn')).toBeInTheDocument()
      expect(screen.getByTestId('email-login-btn')).toBeInTheDocument()
    },
  )
})
