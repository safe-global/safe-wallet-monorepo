import { OAUTH_CALLBACK_ROUTE } from '../oauth'

describe('oauth config', () => {
  describe('HYPERNATIVE_OAUTH_CONFIG', () => {
    const originalEnv = process.env

    beforeEach(() => {
      // Clear env vars to test defaults
      vi.resetModules()
      process.env = { ...originalEnv }
      delete process.env.NEXT_PUBLIC_HYPERNATIVE_API_BASE_URL
      delete process.env.EXPO_PUBLIC_HYPERNATIVE_API_BASE_URL
      delete process.env.NEXT_PUBLIC_HYPERNATIVE_CLIENT_ID
      delete process.env.NEXT_PUBLIC_HYPERNATIVE_REDIRECT_URI
    })

    afterEach(() => {
      process.env = originalEnv
      vi.resetModules()
    })

    it('should have default authUrl', async () => {
      // Re-import after clearing env vars
      const { HYPERNATIVE_OAUTH_CONFIG: config } = await import('../oauth')
      // Default HYPERNATIVE_API_BASE_URL is 'https://api.hypernative.xyz'
      expect(config.authUrl).toBe('https://api.hypernative.xyz/oauth/authorize')
    })

    it('should have default clientId', async () => {
      const { HYPERNATIVE_OAUTH_CONFIG: config } = await import('../oauth')
      expect(config.clientId).toBe('SAFE_WALLET_WEB')
    })

    it('should have default redirectUri as empty string', async () => {
      // Ensure redirectUri env var is cleared before importing
      delete process.env.NEXT_PUBLIC_HYPERNATIVE_REDIRECT_URI
      vi.resetModules()
      const { HYPERNATIVE_OAUTH_CONFIG: config } = await import('../oauth')
      expect(config.redirectUri).toBe('')
    })
  })

  describe('OAUTH_CALLBACK_ROUTE', () => {
    it('should have correct callback route', () => {
      expect(OAUTH_CALLBACK_ROUTE).toBe('/hypernative/oauth-callback')
    })
  })

  describe('MOCK_AUTH_ENABLED', () => {
    const originalEnv = process.env.NEXT_PUBLIC_HN_MOCK_AUTH

    afterEach(() => {
      // Restore original env var
      if (originalEnv !== undefined) {
        process.env.NEXT_PUBLIC_HN_MOCK_AUTH = originalEnv
      } else {
        delete process.env.NEXT_PUBLIC_HN_MOCK_AUTH
      }
    })

    it('should be false when env var is not set', async () => {
      // Temporarily remove the env var
      const originalValue = process.env.NEXT_PUBLIC_HN_MOCK_AUTH
      delete process.env.NEXT_PUBLIC_HN_MOCK_AUTH

      // Reset modules to re-evaluate the config
      vi.resetModules()

      // Re-import to get the new value
      const { MOCK_AUTH_ENABLED: mockAuthEnabled } = await import('../oauth')
      expect(mockAuthEnabled).toBe(false)

      // Restore env var and modules for other tests
      if (originalValue !== undefined) {
        process.env.NEXT_PUBLIC_HN_MOCK_AUTH = originalValue
      }
      vi.resetModules()
    })

    it('should be true when env var is set to "true"', async () => {
      // Set the env var
      const originalValue = process.env.NEXT_PUBLIC_HN_MOCK_AUTH
      process.env.NEXT_PUBLIC_HN_MOCK_AUTH = 'true'

      // Reset modules to re-evaluate the config
      vi.resetModules()

      // Re-import to get the new value
      const { MOCK_AUTH_ENABLED: mockAuthEnabled } = await import('../oauth')
      expect(mockAuthEnabled).toBe(true)

      // Restore env var and modules for other tests
      if (originalValue !== undefined) {
        process.env.NEXT_PUBLIC_HN_MOCK_AUTH = originalValue
      } else {
        delete process.env.NEXT_PUBLIC_HN_MOCK_AUTH
      }
      vi.resetModules()
    })

    it('should be false when env var is set to anything other than "true"', async () => {
      // Set the env var to something other than "true"
      const originalValue = process.env.NEXT_PUBLIC_HN_MOCK_AUTH
      process.env.NEXT_PUBLIC_HN_MOCK_AUTH = 'false'

      // Reset modules to re-evaluate the config
      vi.resetModules()

      // Re-import to get the new value
      const { MOCK_AUTH_ENABLED: mockAuthEnabled } = await import('../oauth')
      expect(mockAuthEnabled).toBe(false)

      // Restore env var and modules for other tests
      if (originalValue !== undefined) {
        process.env.NEXT_PUBLIC_HN_MOCK_AUTH = originalValue
      } else {
        delete process.env.NEXT_PUBLIC_HN_MOCK_AUTH
      }
      vi.resetModules()
    })
  })

  describe('getRedirectUri', () => {
    const originalEnv = process.env

    beforeEach(() => {
      vi.resetModules()
      process.env = { ...originalEnv }
      delete process.env.NEXT_PUBLIC_HYPERNATIVE_REDIRECT_URI
    })

    afterEach(() => {
      process.env = originalEnv
      vi.resetModules()
    })

    it('should return configured redirectUri if available', async () => {
      // Set env var for redirectUri
      process.env.NEXT_PUBLIC_HYPERNATIVE_REDIRECT_URI = 'https://custom-redirect.example.com/callback'
      vi.resetModules()

      const { getRedirectUri: getRedirectUriFn, HYPERNATIVE_OAUTH_CONFIG: config } = await import('../oauth')
      const result = config.redirectUri || getRedirectUriFn()
      expect(result).toBe('https://custom-redirect.example.com/callback')
    })

    it('should construct redirectUri from window.location.origin when available', async () => {
      const { getRedirectUri: getRedirectUriFn } = await import('../oauth')
      expect(getRedirectUriFn()).toBe(`${window.location.origin}/hypernative/oauth-callback`)
    })
  })
})
