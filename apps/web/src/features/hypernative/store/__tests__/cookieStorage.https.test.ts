/**
 * @vitest-environment-options {"url": "https://app.safe.global/"}
 */
import Cookies from 'js-cookie'
import { setAuthCookie } from '../cookieStorage'

vi.mock('js-cookie', () => ({ default: { set: vi.fn() } }))

describe('cookieStorage on HTTPS', () => {
  it('should set secure flag to true', () => {
    setAuthCookie({ access_token: 'test-token', token_type: 'Bearer', expires_in: 3600 })

    const [, , options] = vi.mocked(Cookies.set).mock.calls[0]
    expect(options?.secure).toBe(true)
  })
})
