import { http, HttpResponse } from 'msw'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { faker } from '@faker-js/faker'
import { act, renderHook, waitFor } from '@/tests/test-utils'
import { type SupportSession, useSupportSession } from './useSupportSession'

describe('useSupportSession', () => {
  const sessionHandler = jest.fn()
  let session: SupportSession

  beforeEach(() => {
    jest.useFakeTimers({ advanceTimers: false, doNotFake: ['queueMicrotask'] })
    sessionHandler.mockReset()
    server.use(http.post(`${GATEWAY_URL}/v1/support/session`, ({ request }) => sessionHandler(request)))
    session = {
      appId: faker.string.uuid(),
      email: faker.internet.email(),
      jwt: faker.string.alphanumeric(64),
      expiresAt: Math.floor(Date.now() / 1000) + 600,
      supportEligible: true,
    }
    sessionHandler.mockImplementation(() => HttpResponse.json(session))
  })

  it('loads a session directly and does not poll availability', async () => {
    const { result, unmount } = renderHook(() => useSupportSession(true, 'user'))
    await waitFor(() => expect(result.current.session).toEqual(session))
    expect(sessionHandler).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'POST', credentials: 'include', cache: 'no-store' }),
    )
    await act(async () => jest.advanceTimersByTimeAsync(6000))
    expect(sessionHandler).toHaveBeenCalledTimes(1)
    unmount()
    await act(async () => jest.advanceTimersByTimeAsync(600000))
    expect(sessionHandler).toHaveBeenCalledTimes(1)
  })

  it('discards an extra HMAC field from an authenticated JWT session', async () => {
    sessionHandler.mockImplementation(() =>
      HttpResponse.json({ ...session, emailHash: faker.string.hexadecimal({ length: 64 }) }),
    )
    const { result } = renderHook(() => useSupportSession(true, 'user'))
    await waitFor(() => expect(result.current.session).toEqual(session))
  })

  it.each([
    { open: false, identityKey: 'user' },
    { open: true, identityKey: undefined },
  ])('does not request a session for %j', async ({ open, identityKey }) => {
    const { result } = renderHook(() => useSupportSession(open, identityKey))
    await act(async () => jest.advanceTimersByTimeAsync(6000))
    expect(sessionHandler).not.toHaveBeenCalled()
    expect(result.current.session).toBeUndefined()
  })

  it('clears the identity and cancels refresh when closed', async () => {
    const { result, rerender } = renderHook(({ open }) => useSupportSession(open, 'user'), {
      initialProps: { open: true },
    })
    await waitFor(() => expect(result.current.session).toEqual(session))
    rerender({ open: false })
    expect(result.current.session).toBeUndefined()
    await act(async () => jest.advanceTimersByTimeAsync(600000))
    expect(sessionHandler).toHaveBeenCalledTimes(1)
  })

  it('ignores a late response from the previous user', async () => {
    let resolveFirst!: (response: Response) => void
    sessionHandler.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve
        }),
    )
    const { result, rerender } = renderHook(({ identityKey }) => useSupportSession(true, identityKey), {
      initialProps: { identityKey: 'first-user' },
    })
    await waitFor(() => expect(sessionHandler).toHaveBeenCalledTimes(1))
    rerender({ identityKey: 'second-user' })
    expect(sessionHandler.mock.calls[0][0].signal.aborted).toBe(true)
    await waitFor(() => expect(result.current.session).toEqual(session))
    await act(async () => {
      resolveFirst(HttpResponse.json({ ...session, email: faker.internet.email() }))
    })
    expect(result.current.session).toEqual(session)
  })

  it('reports an unavailable backend without exposing a session', async () => {
    sessionHandler.mockImplementation(() => new HttpResponse(null, { status: 404 }))
    const { result } = renderHook(() => useSupportSession(true, 'user'))
    await waitFor(() => expect(result.current.error).toBeDefined())
    expect(result.current.session).toBeUndefined()
  })
  it('backs off failed refreshes to five minutes, preserves the frame identity and resets on recovery', async () => {
    const { result } = renderHook(() => useSupportSession(true, 'user'))
    await waitFor(() => expect(result.current.session).toEqual(session))
    sessionHandler.mockImplementation(() => HttpResponse.error())
    await act(async () => jest.advanceTimersByTimeAsync(session.expiresAt * 1000 - Date.now() - 30000))
    expect(sessionHandler).toHaveBeenCalledTimes(2)
    for (const delay of [30000, 60000, 120000, 240000, 300000, 300000]) {
      const calls = sessionHandler.mock.calls.length
      await act(async () => jest.advanceTimersByTimeAsync(delay - 1))
      expect(sessionHandler).toHaveBeenCalledTimes(calls)
      await act(async () => jest.advanceTimersByTimeAsync(1))
      expect(sessionHandler).toHaveBeenCalledTimes(calls + 1)
      expect(result.current.session).toEqual(session)
    }
    const recovered = { ...session, expiresAt: Math.floor(Date.now() / 1000) + 900 }
    sessionHandler.mockImplementationOnce(() => HttpResponse.json(recovered))
    await act(async () => jest.advanceTimersByTimeAsync(300000))
    expect(result.current.error).toBeUndefined()
    expect(result.current.session).toEqual(recovered)
    await act(async () => jest.advanceTimersByTimeAsync(recovered.expiresAt * 1000 - Date.now() - 30000))
    const calls = sessionHandler.mock.calls.length
    await act(async () => jest.advanceTimersByTimeAsync(29999))
    expect(sessionHandler).toHaveBeenCalledTimes(calls)
    await act(async () => jest.advanceTimersByTimeAsync(1))
    expect(sessionHandler).toHaveBeenCalledTimes(calls + 1)
  })

  it('manual retry bypasses backoff, clears the old identity and cancels its pending timer', async () => {
    const { result, unmount } = renderHook(() => useSupportSession(true, 'user'))
    await waitFor(() => expect(result.current.session).toEqual(session))
    sessionHandler.mockImplementation(() => HttpResponse.error())
    await act(async () => jest.advanceTimersByTimeAsync(session.expiresAt * 1000 - Date.now() - 30000))
    await act(async () => jest.advanceTimersByTimeAsync(30000))
    await act(async () => jest.advanceTimersByTimeAsync(60000))
    const calls = sessionHandler.mock.calls.length
    sessionHandler.mockImplementationOnce(() =>
      HttpResponse.json({ ...session, expiresAt: Math.floor(Date.now() / 1000) + 600 }),
    )
    await act(async () => result.current.retry())
    expect(sessionHandler).toHaveBeenCalledTimes(calls + 1)
    expect(result.current.error).toBeUndefined()
    await act(async () => jest.advanceTimersByTimeAsync(120000))
    expect(sessionHandler).toHaveBeenCalledTimes(calls + 1)
    unmount()
    await act(async () => jest.advanceTimersByTimeAsync(600000))
    expect(sessionHandler).toHaveBeenCalledTimes(calls + 1)
  })

  it.each([401, 403, 404])('stops retrying and drops the session when refresh returns %s', async (status) => {
    const { result } = renderHook(() => useSupportSession(true, 'user'))
    await waitFor(() => expect(result.current.session).toEqual(session))
    sessionHandler.mockImplementationOnce(() => HttpResponse.error())
    await act(async () => jest.advanceTimersByTimeAsync(session.expiresAt * 1000 - Date.now() - 30000))
    sessionHandler.mockImplementationOnce(() => new HttpResponse(null, { status }))
    await act(async () => jest.advanceTimersByTimeAsync(30000))
    expect(result.current.session).toBeUndefined()
    expect(result.current.error).toBe(
      status === 404 ? 'Support is unavailable. Please try again later.' : 'Please sign in again to access support.',
    )
    await act(async () => jest.advanceTimersByTimeAsync(600000))
    expect(sessionHandler).toHaveBeenCalledTimes(3)
  })
})
