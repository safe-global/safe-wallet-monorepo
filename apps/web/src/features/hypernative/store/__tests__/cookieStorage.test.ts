import type { Mock, MockedFunction } from 'vitest'
import Cookies from 'js-cookie'
import {
  setAuthCookie,
  getAuthCookieData,
  clearAuthCookie,
  markRefreshAbandoned,
  AUTH_COOKIE_CHANGE_EVENT,
} from '../cookieStorage'

// Mock js-cookie
vi.mock('js-cookie', () => ({
  default: {
    set: vi.fn(),
    get: vi.fn(),
    remove: vi.fn(),
  },
}))

describe('cookieStorage', () => {
  const mockCookiesSet = Cookies.set as MockedFunction<typeof Cookies.set>
  // Typed as the single-key overload; the overloaded original cannot take a string return value
  const mockCookiesGet = Cookies.get as unknown as Mock<(...args: [string]) => string | undefined>
  const mockCookiesRemove = Cookies.remove as MockedFunction<typeof Cookies.remove>

  const mockGetReturn = (value: string | undefined): void => {
    mockCookiesGet.mockReturnValue(value)
  }

  const originalDateNow = Date.now
  const originalWindow = global.window

  beforeEach(() => {
    vi.clearAllMocks()
    // Reset Date.now to real implementation
    Date.now = originalDateNow
  })

  afterEach(() => {
    // Restore window if it was modified
    if (global.window !== originalWindow) {
      global.window = originalWindow
    }
  })

  describe('setAuthCookie', () => {
    it('should set cookie with token, tokenType and expiry', () => {
      const token = 'test-token-123'
      const tokenType = 'Bearer'
      const expiresIn = 3600 // 1 hour in seconds

      setAuthCookie({ access_token: token, token_type: tokenType, expires_in: expiresIn })

      expect(mockCookiesSet).toHaveBeenCalledTimes(1)
      const [cookieKey, cookieValue, options] = mockCookiesSet.mock.calls[0]

      expect(cookieKey).toBe('hn_auth')
      expect(cookieValue).toBeDefined()

      const parsedValue = JSON.parse(cookieValue as string)
      expect(parsedValue.token).toBe(token)
      expect(parsedValue.tokenType).toBe(tokenType)
      expect(parsedValue.expiry).toBeGreaterThan(Date.now())
      expect(parsedValue.expiry).toBeLessThanOrEqual(Date.now() + expiresIn * 1000)

      // Check cookie options
      expect(options).toMatchObject({
        sameSite: 'lax',
        path: '/',
      })
      expect(options?.expires).toBeDefined()
    })

    it('should calculate expiry correctly', () => {
      const token = 'test-token'
      const tokenType = 'Bearer'
      const expiresIn = 600 // 10 minutes
      const now = 1000000000
      Date.now = vi.fn(() => now)

      setAuthCookie({ access_token: token, token_type: tokenType, expires_in: expiresIn })

      const [, cookieValue] = mockCookiesSet.mock.calls[0]
      const parsedValue = JSON.parse(cookieValue as string)
      expect(parsedValue.expiry).toBe(now + expiresIn * 1000)
      expect(parsedValue.tokenType).toBe(tokenType)
    })

    it('should set secure flag to false on HTTP', () => {
      setAuthCookie({ access_token: 'test-token', token_type: 'Bearer', expires_in: 3600 })

      const [, , options] = mockCookiesSet.mock.calls[0]
      expect(options?.secure).toBe(false)
    })

    it('should calculate expires correctly from seconds to days', () => {
      const expiresIn = 86400 // 1 day in seconds

      setAuthCookie({ access_token: 'test-token', token_type: 'Bearer', expires_in: expiresIn })

      const [, , options] = mockCookiesSet.mock.calls[0]
      expect(options?.expires).toBe(1) // 1 day
    })

    it('should handle SSR environment (no window)', () => {
      // Remove window to simulate SSR
      delete (global as { window?: unknown }).window

      setAuthCookie({ access_token: 'test-token', token_type: 'Bearer', expires_in: 3600 })

      const [, , options] = mockCookiesSet.mock.calls[0]
      expect(options?.secure).toBe(false) // Should default to false when window is undefined
    })

    it('should handle different token types', () => {
      setAuthCookie({ access_token: 'test-token', token_type: 'Custom', expires_in: 3600 })

      const [, cookieValue] = mockCookiesSet.mock.calls[0]
      const parsedValue = JSON.parse(cookieValue as string)
      expect(parsedValue.tokenType).toBe('Custom')
    })
  })

  describe('getAuthCookieData', () => {
    it('should return auth data when cookie exists and is valid', () => {
      const token = 'valid-token-123'
      const tokenType = 'Bearer'
      const expiry = Date.now() + 3600000 // 1 hour from now
      const cookieValue = JSON.stringify({ token, tokenType, expiry })

      mockGetReturn(cookieValue)

      const result = getAuthCookieData()

      expect(result).toBeDefined()
      expect(result?.token).toBe(token)
      expect(result?.tokenType).toBe(tokenType)
      expect(result?.expiry).toBe(expiry)
      expect(mockCookiesGet).toHaveBeenCalledWith('hn_auth')
    })

    it('should return undefined when cookie does not exist', () => {
      mockGetReturn(undefined)

      const result = getAuthCookieData()

      expect(result).toBeUndefined()
    })

    it('should return undefined and clear cookie when token is expired', () => {
      const token = 'expired-token'
      const tokenType = 'Bearer'
      const expiry = Date.now() - 1000 // 1 second ago
      const cookieValue = JSON.stringify({ token, tokenType, expiry })

      mockGetReturn(cookieValue)

      const result = getAuthCookieData()

      expect(result).toBeUndefined()
      expect(mockCookiesRemove).toHaveBeenCalledWith('hn_auth', { path: '/' })
    })

    it('should return undefined and clear cookie when JSON is invalid', () => {
      mockGetReturn('invalid-json{')

      const result = getAuthCookieData()

      expect(result).toBeUndefined()
      expect(mockCookiesRemove).toHaveBeenCalledWith('hn_auth', { path: '/' })
    })

    it('should return undefined when cookie value is empty string', () => {
      mockGetReturn('')

      const result = getAuthCookieData()

      expect(result).toBeUndefined()
    })

    it('should return undefined when token is exactly at expiry time', () => {
      const now = 1000000000
      Date.now = vi.fn(() => now)
      const expiry = now // Exactly at expiry
      const cookieValue = JSON.stringify({ token: 'test-token', tokenType: 'Bearer', expiry })

      mockGetReturn(cookieValue)

      const result = getAuthCookieData()

      expect(result).toBeUndefined()
      expect(mockCookiesRemove).toHaveBeenCalledWith('hn_auth', { path: '/' })
    })

    it('should return data with different token types', () => {
      const token = 'custom-token'
      const tokenType = 'Custom'
      const expiry = Date.now() + 3600000
      const cookieValue = JSON.stringify({ token, tokenType, expiry })

      mockGetReturn(cookieValue)

      const result = getAuthCookieData()

      expect(result?.tokenType).toBe(tokenType)
    })
  })

  describe('clearAuthCookie', () => {
    it('should remove cookie with correct options', () => {
      clearAuthCookie()

      expect(mockCookiesRemove).toHaveBeenCalledTimes(1)
      expect(mockCookiesRemove).toHaveBeenCalledWith('hn_auth', { path: '/' })
    })

    it('should be called when token is expired', () => {
      const expiry = Date.now() - 1000
      const cookieValue = JSON.stringify({ token: 'expired-token', tokenType: 'Bearer', expiry })

      mockGetReturn(cookieValue)

      getAuthCookieData()

      expect(mockCookiesRemove).toHaveBeenCalledWith('hn_auth', { path: '/' })
    })

    it('should be called when JSON is invalid', () => {
      mockGetReturn('invalid-json')

      getAuthCookieData()

      expect(mockCookiesRemove).toHaveBeenCalledWith('hn_auth', { path: '/' })
    })
  })

  describe('edge cases', () => {
    it('should handle cookie with missing token field', () => {
      const cookieValue = JSON.stringify({ tokenType: 'Bearer', expiry: Date.now() + 3600000 })

      mockGetReturn(cookieValue)

      const result = getAuthCookieData()

      // Function parses JSON successfully and returns object even if token is missing
      // The expiry check passes, so it returns the data object
      expect(result).toBeDefined()
      expect(result?.token).toBeUndefined()
      expect(result?.tokenType).toBe('Bearer')
    })

    it('should handle cookie with missing tokenType field', () => {
      const cookieValue = JSON.stringify({ token: 'test-token', expiry: Date.now() + 3600000 })

      mockGetReturn(cookieValue)

      // This tests backward compatibility with old cookie format (before tokenType was added)
      const result = getAuthCookieData()

      // Function parses JSON successfully and returns object even if tokenType is missing
      expect(result).toBeDefined()
      expect(result?.token).toBe('test-token')
      expect(result?.tokenType).toBeUndefined()
    })

    it('should handle cookie with missing expiry field', () => {
      const cookieValue = JSON.stringify({ token: 'test-token', tokenType: 'Bearer' })

      mockGetReturn(cookieValue)

      const result = getAuthCookieData()

      // Missing expiry: Date.now() >= undefined evaluates to false (undefined coerced to NaN)
      // So the function returns the data object, but expiry will be undefined
      expect(result).toBeDefined()
      expect(result?.token).toBe('test-token')
      expect(result?.expiry).toBeUndefined()
    })

    it('should handle cookie with null token but valid expiry', () => {
      const expiry = Date.now() + 3600000
      const cookieValue = JSON.stringify({ token: null, tokenType: 'Bearer', expiry })

      mockGetReturn(cookieValue)

      const result = getAuthCookieData()

      // TypeScript typing expects string, but runtime might handle null
      // The function should return the data object even if token is null
      expect(result).toBeDefined()
      expect(result?.token).toBeNull()
    })

    it('should handle cookie with null expiry (treated as expired)', () => {
      const cookieValue = JSON.stringify({ token: 'test-token', tokenType: 'Bearer', expiry: null })

      mockGetReturn(cookieValue)

      const result = getAuthCookieData()

      // null expiry is coerced to 0 in comparison, which is always <= Date.now(), so treated as expired
      expect(result).toBeUndefined()
      expect(mockCookiesRemove).toHaveBeenCalled()
    })

    it('should handle very large expiry values', () => {
      const token = 'test-token'
      const tokenType = 'Bearer'
      const expiry = Number.MAX_SAFE_INTEGER
      const cookieValue = JSON.stringify({ token, tokenType, expiry })

      mockGetReturn(cookieValue)

      const result = getAuthCookieData()

      expect(result).toBeDefined()
      expect(result?.token).toBe(token)
      expect(result?.tokenType).toBe(tokenType)
      expect(result?.expiry).toBe(expiry)
    })

    it('should handle zero expiry time', () => {
      const now = 1000000000
      Date.now = vi.fn(() => now)
      const expiry = 0
      const cookieValue = JSON.stringify({ token: 'test-token', tokenType: 'Bearer', expiry })

      mockGetReturn(cookieValue)

      const result = getAuthCookieData()

      // Zero expiry is always <= Date.now(), so treated as expired
      expect(result).toBeUndefined()
      expect(mockCookiesRemove).toHaveBeenCalled()
    })

    it('should handle empty tokenType', () => {
      const token = 'test-token'
      const tokenType = ''
      const expiry = Date.now() + 3600000
      const cookieValue = JSON.stringify({ token, tokenType, expiry })

      mockGetReturn(cookieValue)

      const result = getAuthCookieData()

      expect(result).toBeDefined()
      expect(result?.tokenType).toBe('')
    })
  })

  describe('refresh token support', () => {
    it('should store the refresh token and set the cookie lifetime from the refresh window, not the access token', () => {
      const now = 1000000000
      Date.now = vi.fn(() => now)

      setAuthCookie({
        access_token: 'access-token',
        token_type: 'Bearer',
        expires_in: 300,
        refresh_token: 'refresh-token',
        refresh_expires_in: 2592000,
      })

      const [, cookieValue, options] = mockCookiesSet.mock.calls[0]
      const parsedValue = JSON.parse(cookieValue as string)

      expect(parsedValue.expiry).toBe(now + 300 * 1000)
      expect(parsedValue.refreshToken).toBe('refresh-token')
      expect(parsedValue.refreshExpiry).toBe(now + 2592000 * 1000)
      expect(options?.expires).toBe(30) // cookie lives for the refresh window (30 days), not 5 minutes
    })

    it('should survive access-token expiry while the refresh window is still open', () => {
      const now = 1000000000
      Date.now = vi.fn(() => now)
      const cookieValue = JSON.stringify({
        token: 'stale-token',
        tokenType: 'Bearer',
        expiry: now - 1000, // access token already expired
        refreshToken: 'refresh-token',
        refreshExpiry: now + 2591000000, // refresh window still open
      })

      mockGetReturn(cookieValue)

      const result = getAuthCookieData()

      expect(result).toBeDefined()
      expect(result?.token).toBe('stale-token')
      expect(result?.refreshToken).toBe('refresh-token')
      expect(mockCookiesRemove).not.toHaveBeenCalled()
    })

    it('should keep the cookie for the access token when the refresh token expires first', () => {
      const now = 1000000000
      Date.now = vi.fn(() => now)

      setAuthCookie({
        access_token: 'access-token',
        token_type: 'Bearer',
        expires_in: 300,
        refresh_token: 'refresh-token',
        refresh_expires_in: 60,
      })

      const [, cookieValue, options] = mockCookiesSet.mock.calls[0]
      expect(options?.expires).toBe(300 / (24 * 60 * 60))

      Date.now = vi.fn(() => now + 120_000)
      mockGetReturn(cookieValue as string)
      expect(getAuthCookieData()?.token).toBe('access-token')
      expect(mockCookiesRemove).not.toHaveBeenCalled()
    })

    it('should clear the cookie once the refresh window itself has closed', () => {
      const now = 1000000000
      Date.now = vi.fn(() => now)
      const cookieValue = JSON.stringify({
        token: 'stale-token',
        tokenType: 'Bearer',
        expiry: now - 1000,
        refreshToken: 'refresh-token',
        refreshExpiry: now - 1,
      })

      mockGetReturn(cookieValue)

      const result = getAuthCookieData()

      expect(result).toBeUndefined()
      expect(mockCookiesRemove).toHaveBeenCalledWith('hn_auth', { path: '/' })
    })

    it('should degrade a legacy cookie with no refreshToken to clearing on the access token expiry', () => {
      const now = 1000000000
      Date.now = vi.fn(() => now)
      const cookieValue = JSON.stringify({ token: 'legacy-token', tokenType: 'Bearer', expiry: now - 1 })

      mockGetReturn(cookieValue)

      const result = getAuthCookieData()

      expect(result).toBeUndefined()
      expect(mockCookiesRemove).toHaveBeenCalledWith('hn_auth', { path: '/' })
    })

    it('should not set a refreshToken/refreshExpiry when no refresh args are given (legacy call sites)', () => {
      setAuthCookie({ access_token: 'access-token', token_type: 'Bearer', expires_in: 300 })

      const [, cookieValue] = mockCookiesSet.mock.calls[0]
      const parsedValue = JSON.parse(cookieValue as string)

      expect(parsedValue.refreshToken).toBeUndefined()
      expect(parsedValue.refreshExpiry).toBeUndefined()
    })
  })

  describe('abandoned refresh token', () => {
    const now = 1000000000

    const cookieWith = (overrides: Record<string, unknown> = {}) =>
      JSON.stringify({
        token: 'access-token',
        tokenType: 'Bearer',
        expiry: now + 30_000,
        refreshToken: 'refresh-token',
        refreshExpiry: now + 2592000 * 1000,
        ...overrides,
      })

    beforeEach(() => {
      Date.now = vi.fn(() => now)
    })

    it('should mark the refresh token abandoned in the cookie, keeping it for the access token lifetime', () => {
      mockGetReturn(cookieWith())

      markRefreshAbandoned('refresh-token')

      expect(mockCookiesSet).toHaveBeenCalledTimes(1)
      const [cookieKey, cookieValue, options] = mockCookiesSet.mock.calls[0]
      expect(cookieKey).toBe('hn_auth')
      expect(JSON.parse(cookieValue as string)).toEqual(JSON.parse(cookieWith({ refreshAbandoned: true })))
      expect(options?.expires).toBe(30 / (24 * 60 * 60))
    })

    it('should not mark a cookie whose refresh token has already been rotated by someone else', () => {
      mockGetReturn(cookieWith({ refreshToken: 'newer-refresh-token' }))

      markRefreshAbandoned('refresh-token')

      expect(mockCookiesSet).not.toHaveBeenCalled()
    })

    it('should keep an abandoned cookie while its access token is still valid', () => {
      mockGetReturn(cookieWith({ refreshAbandoned: true }))

      const result = getAuthCookieData()

      expect(result?.token).toBe('access-token')
      expect(result?.refreshAbandoned).toBe(true)
      expect(mockCookiesRemove).not.toHaveBeenCalled()
    })

    it('should clear an abandoned cookie once its access token expires, since nothing can recover it', () => {
      mockGetReturn(cookieWith({ refreshAbandoned: true, expiry: now - 1 }))

      const result = getAuthCookieData()

      expect(result).toBeUndefined()
      expect(mockCookiesRemove).toHaveBeenCalledWith('hn_auth', { path: '/' })
    })

    it('should drop the abandoned flag when a new token pair is written', () => {
      setAuthCookie({
        access_token: 'access-token',
        token_type: 'Bearer',
        expires_in: 300,
        refresh_token: 'fresh-refresh-token',
        refresh_expires_in: 2592000,
      })

      const [, cookieValue] = mockCookiesSet.mock.calls[0]
      expect(JSON.parse(cookieValue as string).refreshAbandoned).toBeUndefined()
    })

    it('should not write anything when there is no cookie', () => {
      mockGetReturn(undefined)

      markRefreshAbandoned('refresh-token')

      expect(mockCookiesSet).not.toHaveBeenCalled()
    })
  })

  describe('change event', () => {
    const listener = vi.fn()

    beforeEach(() => {
      window.addEventListener(AUTH_COOKIE_CHANGE_EVENT, listener)
    })

    afterEach(() => {
      window.removeEventListener(AUTH_COOKIE_CHANGE_EVENT, listener)
    })

    it('should notify this tab when the cookie is written', () => {
      setAuthCookie({ access_token: 'access-token', token_type: 'Bearer', expires_in: 300 })

      expect(listener).toHaveBeenCalledTimes(1)
    })

    it('should notify this tab when the cookie is cleared', () => {
      clearAuthCookie()

      expect(listener).toHaveBeenCalledTimes(1)
    })

    it('should notify this tab when the refresh token is abandoned', () => {
      const now = 1000000000
      Date.now = vi.fn(() => now)
      mockGetReturn(
        JSON.stringify({
          token: 'access-token',
          tokenType: 'Bearer',
          expiry: now + 30_000,
          refreshToken: 'refresh-token',
          refreshExpiry: now + 60_000,
        }),
      )

      markRefreshAbandoned('refresh-token')

      expect(listener).toHaveBeenCalledTimes(1)
    })
  })
})
