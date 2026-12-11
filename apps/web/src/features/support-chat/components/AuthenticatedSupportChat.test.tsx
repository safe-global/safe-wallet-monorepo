import { http, HttpResponse } from 'msw'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { faker } from '@faker-js/faker'
import { act, fireEvent, render, screen, waitFor } from '@/tests/test-utils'
import type { SupportSession } from '../public/hooks/useSupportSession'
import AuthenticatedSupportChat from './AuthenticatedSupportChat'

const props = {
  chatUrl: 'https://support.test/chat',
  identityKey: 'user',
  open: true,
  onClose: jest.fn(),
}

describe('AuthenticatedSupportChat', () => {
  const sessionHandler = jest.fn()
  let session: SupportSession

  beforeEach(() => {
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

  async function readyFrame() {
    const frame = (await screen.findByTitle('Safe Support Chat')) as HTMLIFrameElement
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://support.test',
          source: frame.contentWindow,
          data: { type: 'pylon-chat-ready' },
        }),
      )
    })
    return frame
  }

  it('shows loading and retry states while resolving a signed-in identity', () => {
    const retryIdentity = jest.fn()
    const { rerender } = render(<AuthenticatedSupportChat {...props} identityKey={undefined} identityPending />)
    expect(screen.getByLabelText('Loading support')).toBeInTheDocument()
    expect(screen.queryByText('Sign in')).not.toBeInTheDocument()
    rerender(
      <AuthenticatedSupportChat {...props} identityKey={undefined} identityError retryIdentity={retryIdentity} />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(retryIdentity).toHaveBeenCalledTimes(1)
  })

  it('keeps the same iframe while refreshing and after receiving a new token', async () => {
    render(<AuthenticatedSupportChat {...props} />)
    const frame = await readyFrame()
    let resolveRefresh!: (response: Response) => void
    sessionHandler.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRefresh = resolve
        }),
    )
    await act(async () => {
      await jest.advanceTimersByTimeAsync(session.expiresAt * 1000 - Date.now() - 30000)
    })
    expect(sessionHandler).toHaveBeenCalledTimes(2)
    expect(screen.getByTitle('Safe Support Chat')).toBe(frame)
    const refreshed = { ...session, jwt: faker.string.alphanumeric(64), expiresAt: session.expiresAt + 600 }
    await act(async () => {
      resolveRefresh(HttpResponse.json(refreshed))
    })
    expect(screen.getByTitle('Safe Support Chat')).toBe(frame)
    sessionHandler.mockImplementationOnce(() => HttpResponse.error())
    await act(async () => {
      await jest.advanceTimersByTimeAsync(refreshed.expiresAt * 1000 - Date.now() - 30000)
    })
    expect(sessionHandler).toHaveBeenCalledTimes(3)
    expect(screen.getByTitle('Safe Support Chat')).toBe(frame)
  })

  it('removes the open iframe and stops refreshes when the gateway returns 404', async () => {
    render(<AuthenticatedSupportChat {...props} />)
    await readyFrame()
    sessionHandler.mockImplementationOnce(() => new HttpResponse(null, { status: 404 }))
    await act(async () => jest.advanceTimersByTimeAsync(session.expiresAt * 1000 - Date.now() - 30000))
    expect(screen.queryByTitle('Safe Support Chat')).not.toBeInTheDocument()
    expect(screen.getByText('Support is unavailable. Please try again later.')).toBeInTheDocument()
    await act(async () => jest.advanceTimersByTimeAsync(600000))
    expect(sessionHandler).toHaveBeenCalledTimes(2)
  })

  it('times out a stalled identity request and lets the user retry', async () => {
    sessionHandler.mockImplementationOnce(
      ({ signal }: Request) =>
        new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
        }),
    )
    render(<AuthenticatedSupportChat {...props} />)
    expect(screen.getByLabelText('Loading support')).toBeInTheDocument()
    await act(async () => {
      await jest.advanceTimersByTimeAsync(20000)
    })
    expect(screen.getByText('Support did not respond. Please try again.')).toBeInTheDocument()
    expect(sessionHandler.mock.calls[0][0].signal.aborted).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(screen.getByTitle('Safe Support Chat')).toBeInTheDocument())
    expect(sessionHandler).toHaveBeenCalledTimes(2)
  })

  it('replaces the iframe when refresh selects a different widget', async () => {
    render(<AuthenticatedSupportChat {...props} />)
    const frame = await readyFrame()
    sessionHandler.mockImplementationOnce(() =>
      HttpResponse.json({ ...session, appId: faker.string.uuid(), expiresAt: session.expiresAt + 600 }),
    )
    await act(async () => {
      await jest.advanceTimersByTimeAsync(session.expiresAt * 1000 - Date.now() - 30000)
    })
    expect(screen.getByTitle('Safe Support Chat')).not.toBe(frame)
  })
  it('fetches a fresh identity before retrying an unavailable iframe', async () => {
    render(<AuthenticatedSupportChat {...props} />)
    const frame = await readyFrame()
    act(() =>
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://support.test',
          source: frame.contentWindow,
          data: { type: 'pylon-chat-error' },
        }),
      ),
    )
    let resolveRetry!: (response: unknown) => void
    sessionHandler.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRetry = resolve
        }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.queryByTitle('Safe Support Chat')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Loading support')).toBeInTheDocument()
    await waitFor(() => expect(sessionHandler).toHaveBeenCalledTimes(2))
    await act(async () => resolveRetry(HttpResponse.json({ ...session, jwt: 'fresh-token' })))
    const replacement = screen.getByTitle('Safe Support Chat') as HTMLIFrameElement
    expect(replacement).not.toBe(frame)
    const post = jest.spyOn(replacement.contentWindow!, 'postMessage')
    act(() =>
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://support.test',
          source: replacement.contentWindow,
          data: { type: 'pylon-request-config' },
        }),
      ),
    )
    expect(post).toHaveBeenCalledWith(
      expect.objectContaining({ payload: { chatSettings: expect.objectContaining({ jwt: 'fresh-token' }) } }),
      'https://support.test',
    )
  })

  it('forwards a refreshed JWT to the existing frame without interrupting it', async () => {
    render(<AuthenticatedSupportChat {...props} />)
    const frame = await readyFrame()
    const post = jest.spyOn(frame.contentWindow!, 'postMessage')
    sessionHandler.mockImplementationOnce(() =>
      HttpResponse.json({ ...session, jwt: 'refreshed-token', expiresAt: session.expiresAt + 600 }),
    )
    await act(async () => jest.advanceTimersByTimeAsync(session.expiresAt * 1000 - Date.now() - 30000))
    expect(screen.getByTitle('Safe Support Chat')).toBe(frame)
    expect(post).toHaveBeenCalledWith(
      expect.objectContaining({ payload: { chatSettings: expect.objectContaining({ jwt: 'refreshed-token' }) } }),
      'https://support.test',
    )
  })

  it('clears the old frame on logout or authenticated user change', async () => {
    const { rerender } = render(<AuthenticatedSupportChat {...props} />)
    const frame = await readyFrame()
    rerender(<AuthenticatedSupportChat {...props} identityKey={undefined} />)
    expect(screen.queryByTitle('Safe Support Chat')).not.toBeInTheDocument()
    rerender(<AuthenticatedSupportChat {...props} identityKey="another-user" />)
    expect(await screen.findByTitle('Safe Support Chat')).not.toBe(frame)
  })
})
