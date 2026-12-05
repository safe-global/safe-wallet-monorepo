import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { act, renderHook, waitFor } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { ELEVATION_REQUIRED_ERROR } from '@/features/oidc-auth/public/utils/elevation'
import { useCurrencyChange } from './useCurrencyChange'

const SPACE_ID = faker.string.uuid()
const SETTINGS_URL = `${GATEWAY_URL}/v1/spaces/${SPACE_ID}/settings`

const answerPatch = (response: () => Response) => {
  const bodies: unknown[] = []
  server.use(
    http.patch(SETTINGS_URL, async ({ request }) => {
      bodies.push(await request.json())
      return response()
    }),
  )
  return bodies
}

const renderChange = () => renderHook(() => useCurrencyChange(SPACE_ID, 'USD'))

const chooseAndConfirm = async (result: ReturnType<typeof renderChange>['result'], code: string) => {
  act(() => result.current.select(code))
  act(() => result.current.openConfirmation())
  await act(() => result.current.confirm())
}

describe('useCurrencyChange', () => {
  it('starts on the current currency with nothing to save', () => {
    const { result } = renderChange()

    expect(result.current.selected).toBe('USD')
    expect(result.current.isChanged).toBe(false)
  })

  it('saves the chosen currency and closes the confirmation', async () => {
    const bodies = answerPatch(() => HttpResponse.json({ currency: 'EUR' }))
    const { result } = renderChange()

    await chooseAndConfirm(result, 'EUR')

    expect(bodies).toEqual([{ currency: 'EUR' }])
    await waitFor(() => expect(result.current.isConfirming).toBe(false))
    expect(result.current.saveFailed).toBe(false)
  })

  it('sends one request when confirm is clicked twice while saving', async () => {
    const bodies = answerPatch(() => HttpResponse.json({ currency: 'EUR' }))
    const { result } = renderChange()
    act(() => result.current.select('EUR'))
    act(() => result.current.openConfirmation())

    await act(() => Promise.all([result.current.confirm(), result.current.confirm()]))

    expect(bodies).toHaveLength(1)
  })

  it('keeps the confirmation open with an error when the gateway refuses the currency', async () => {
    answerPatch(() => HttpResponse.json({ message: 'Unsupported currency' }, { status: 422 }))
    const { result } = renderChange()

    await chooseAndConfirm(result, 'EUR')

    expect(result.current.isConfirming).toBe(true)
    expect(result.current.saveFailed).toBe(true)
    expect(result.current.selected).toBe('EUR')
  })

  it('shows no save error when the admin closes the identity check', async () => {
    answerPatch(() => HttpResponse.json({ message: ELEVATION_REQUIRED_ERROR }, { status: 403 }))
    const { result } = renderChange()

    await chooseAndConfirm(result, 'EUR')

    expect(result.current.isConfirming).toBe(true)
    expect(result.current.saveFailed).toBe(false)
  })

  it('clears the error when the confirmation closes', async () => {
    answerPatch(() => HttpResponse.json({ message: 'Unsupported currency' }, { status: 422 }))
    const { result } = renderChange()
    await chooseAndConfirm(result, 'EUR')

    act(() => result.current.closeConfirmation())

    expect(result.current.isConfirming).toBe(false)
    expect(result.current.saveFailed).toBe(false)
  })

  it('goes back to the current currency on cancel', () => {
    const { result } = renderChange()
    act(() => result.current.select('EUR'))

    act(() => result.current.cancel())

    expect(result.current.selected).toBe('USD')
    expect(result.current.isChanged).toBe(false)
  })
})
