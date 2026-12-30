import type { MockInstance } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import useThirdPartyCookies from './useThirdPartyCookies'

const COOKIE_CHECK_URL = 'https://third-party-cookies-check.gnosis-safe.com'
const COOKIE_CHECK_ORIGIN = new URL(COOKIE_CHECK_URL).origin

vi.mock('@/config/constants', () => ({
  SAFE_APPS_THIRD_PARTY_COOKIES_CHECK_URL: 'https://third-party-cookies-check.gnosis-safe.com',
}))

describe('useThirdPartyCookies', () => {
  let appendChildSpy: MockInstance
  let removeChildSpy: MockInstance

  beforeEach(() => {
    appendChildSpy = vi.spyOn(document.body, 'appendChild').mockImplementation((node) => node)
    removeChildSpy = vi.spyOn(document.body, 'removeChild').mockImplementation((node) => node)
  })

  afterEach(() => {
    appendChildSpy.mockRestore()
    removeChildSpy.mockRestore()
  })

  it('should accept cookie check messages from the expected origin', () => {
    const { result } = renderHook(() => useThirdPartyCookies())

    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: COOKIE_CHECK_ORIGIN,
          data: { isCookieEnabled: false },
        }),
      )
    })

    expect(result.current.thirdPartyCookiesDisabled).toBe(true)
  })

  it('should ignore cookie check messages from unexpected origins', () => {
    const { result } = renderHook(() => useThirdPartyCookies())

    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://evil.com',
          data: { isCookieEnabled: false },
        }),
      )
    })

    expect(result.current.thirdPartyCookiesDisabled).toBe(false)
  })

  it('should use the cookie check origin instead of wildcard when posting to iframe', () => {
    const mockPostMessage = vi.fn()
    let capturedOnload: (() => void) | null = null

    const origCreateElement = document.createElement.bind(document)
    const createElementSpy = vi.spyOn(document, 'createElement').mockImplementation((tag: string, options?: any) => {
      if (tag === 'iframe') {
        const fakeIframe = {
          src: '',
          setAttribute: vi.fn(),
          set onload(fn: () => void) {
            capturedOnload = fn
          },
          contentWindow: { postMessage: mockPostMessage },
        }
        return fakeIframe as unknown as HTMLIFrameElement
      }
      return origCreateElement(tag, options)
    })

    renderHook(() => useThirdPartyCookies())

    // Trigger the onload callback that was set by createIframe
    act(() => {
      capturedOnload?.()
    })

    expect(mockPostMessage).toHaveBeenCalledWith({ test: 'cookie' }, COOKIE_CHECK_ORIGIN)
    expect(mockPostMessage).not.toHaveBeenCalledWith(expect.anything(), '*')

    createElementSpy.mockRestore()
  })
})
