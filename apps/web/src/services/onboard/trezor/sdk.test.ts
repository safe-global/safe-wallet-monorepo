import type { MockedFunction } from 'vitest'
import { getTrezorSdk } from './sdk'

vi.mock('@trezor/connect-web', () => ({
  default: {
    init: vi.fn().mockResolvedValue(undefined),
    dispose: vi.fn(),
  },
}))

const mockTrezorConnect = (await import('@trezor/connect-web')).default as unknown as {
  init: MockedFunction<(settings: unknown) => Promise<void>>
  dispose: MockedFunction<() => void>
}

describe('getTrezorSdk', () => {
  afterEach(async () => {
    await (await getTrezorSdk()).disconnect()
    vi.clearAllMocks()
  })

  it('initializes Trezor Connect with the app name that Trezor Suite requires for its permission prompt', async () => {
    await getTrezorSdk()

    expect(mockTrezorConnect.init).toHaveBeenCalledTimes(1)
    expect(mockTrezorConnect.init).toHaveBeenCalledWith(
      expect.objectContaining({ manifest: expect.objectContaining({ appName: 'Safe{Wallet}' }) }),
    )
  })

  it('keeps the Suite popup on Trezor when the page has an element with the id __SUITE_WEB_URL__', async () => {
    const link = document.createElement('a')
    link.id = '__SUITE_WEB_URL__'
    link.href = 'https://attacker.example/x'
    document.body.appendChild(link)

    await getTrezorSdk()

    const suiteWebUrl: unknown = Reflect.get(window, '__SUITE_WEB_URL__')
    link.remove()
    expect(suiteWebUrl).toBe('')
    expect(() => Reflect.set(window, '__SUITE_WEB_URL__', 'https://attacker.example')).not.toThrow()
    expect(Reflect.get(window, '__SUITE_WEB_URL__')).toBe('')
  })

  it('initializes Trezor Connect only once', async () => {
    await getTrezorSdk()
    await getTrezorSdk()

    expect(mockTrezorConnect.init).toHaveBeenCalledTimes(1)
  })
})
