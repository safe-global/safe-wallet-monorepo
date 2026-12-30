import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { act, renderHook, waitFor } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { ELEVATION_REQUIRED_ERROR } from '@/features/oidc-auth/public/utils/elevation'
import { Errors, logError } from '@/services/exceptions'
import { useSpaceSettingsGetV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { useCurrencyChange } from './useCurrencyChange'

vi.mock('@/services/exceptions', async () => ({
  ...(await vi.importActual('@/services/exceptions')),
  logError: vi.fn(),
}))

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

const chooseAndConfirm = async (result: { current: ReturnType<typeof useCurrencyChange> }, code: string) => {
  act(() => result.current.select(code))
  act(() => result.current.openConfirmation())
  await act(() => result.current.confirm())
}

describe('useCurrencyChange', () => {
  beforeEach(() => vi.clearAllMocks())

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
    expect(result.current.saveError).toBeUndefined()
  })

  it('shows the saved currency while the Workspace settings reload', async () => {
    let releaseReload = () => {}
    let settingsRequests = 0
    server.use(
      http.get(SETTINGS_URL, async () => {
        settingsRequests += 1
        if (settingsRequests === 1) {
          return HttpResponse.json({ currency: 'USD' })
        }
        await new Promise<void>((resolve) => (releaseReload = resolve))
        return HttpResponse.json({ currency: 'EUR' })
      }),
    )
    answerPatch(() => HttpResponse.json({ currency: 'EUR' }))
    const { result } = renderHook(() => {
      const { currentData } = useSpaceSettingsGetV1Query({ spaceId: SPACE_ID })
      return useCurrencyChange(SPACE_ID, currentData?.currency ?? '')
    })
    await waitFor(() => expect(result.current.selected).toBe('USD'))

    await chooseAndConfirm(result, 'EUR')

    expect(result.current.selected).toBe('EUR')
    expect(result.current.isChanged).toBe(false)
    releaseReload()
  })

  it('sends one request when confirm is clicked twice while saving', async () => {
    const bodies = answerPatch(() => HttpResponse.json({ currency: 'EUR' }))
    const { result } = renderChange()
    act(() => result.current.select('EUR'))
    act(() => result.current.openConfirmation())

    await act(() => Promise.all([result.current.confirm(), result.current.confirm()]))

    expect(bodies).toHaveLength(1)
  })

  it('keeps the confirmation open with the reason and logs it when the gateway refuses the currency', async () => {
    const message = faker.lorem.sentence()
    answerPatch(() => HttpResponse.json({ message }, { status: 422 }))
    const { result } = renderChange()

    await chooseAndConfirm(result, 'EUR')

    expect(result.current.isConfirming).toBe(true)
    expect(result.current.saveError).toBe(message)
    expect(logError).toHaveBeenCalledWith(Errors._662, expect.objectContaining({ status: 422 }))
    expect(result.current.selected).toBe('EUR')
  })

  it('shows no save error when the admin closes the identity check', async () => {
    answerPatch(() => HttpResponse.json({ message: ELEVATION_REQUIRED_ERROR }, { status: 403 }))
    const { result } = renderChange()

    await chooseAndConfirm(result, 'EUR')

    expect(result.current.isConfirming).toBe(true)
    expect(logError).not.toHaveBeenCalled()
    expect(result.current.saveError).toBeUndefined()
  })

  it('clears the error when the confirmation closes', async () => {
    answerPatch(() => HttpResponse.json({ message: faker.lorem.sentence() }, { status: 422 }))
    const { result } = renderChange()
    await chooseAndConfirm(result, 'EUR')

    act(() => result.current.closeConfirmation())

    expect(result.current.isConfirming).toBe(false)
    expect(result.current.saveError).toBeUndefined()
  })

  it('goes back to the current currency on cancel', () => {
    const { result } = renderChange()
    act(() => result.current.select('EUR'))

    act(() => result.current.cancel())

    expect(result.current.selected).toBe('USD')
    expect(result.current.isChanged).toBe(false)
  })
})
