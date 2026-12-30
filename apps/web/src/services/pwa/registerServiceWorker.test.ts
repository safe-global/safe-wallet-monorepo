import type { Mock } from 'vitest'
import { registerServiceWorker, __resetRegisterServiceWorkerForTests } from './registerServiceWorker'

vi.mock('@/services/observability', () => ({
  logger: {
    debug: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  },
}))

const { logger } = (await import('@/services/observability')) as unknown as { logger: { info: Mock; warn: Mock } }

const registrationStub = () => ({ installing: null, waiting: null, active: null, addEventListener: vi.fn() })

describe('registerServiceWorker', () => {
  const originalServiceWorker = (navigator as unknown as { serviceWorker?: unknown }).serviceWorker
  const originalCaches = (window as unknown as { caches?: unknown }).caches

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SERVICE_WORKER_ENABLED = 'true'
    Object.defineProperty(window, 'caches', { value: {}, configurable: true })
  })

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_SERVICE_WORKER_ENABLED
    vi.clearAllMocks()
    __resetRegisterServiceWorkerForTests()
    Object.defineProperty(navigator, 'serviceWorker', { value: originalServiceWorker, configurable: true })
    Object.defineProperty(window, 'caches', { value: originalCaches, configurable: true })
  })

  const mockServiceWorkerContainer = (register: Mock) => {
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { register, controller: null, addEventListener: vi.fn() },
      configurable: true,
    })
  }

  it('registers /sw.js at the root scope', async () => {
    const register = vi.fn().mockResolvedValue(registrationStub())
    mockServiceWorkerContainer(register)

    await registerServiceWorker()

    expect(register).toHaveBeenCalledTimes(1)
    expect(register).toHaveBeenCalledWith(`${window.location.origin}/sw.js`, { scope: '/' })
    expect(logger.info).not.toHaveBeenCalled()
    expect(logger.warn).not.toHaveBeenCalled()
  })

  it('does nothing when navigator has no serviceWorker property (e.g. some private-browsing modes)', async () => {
    delete (navigator as unknown as { serviceWorker?: unknown }).serviceWorker

    await expect(registerServiceWorker()).resolves.toBeUndefined()

    expect(logger.info).not.toHaveBeenCalled()
  })

  it.each([
    ['dev and E2E builds, which emit no sw.js', 'false'],
    ['a build without the flag', undefined],
  ])('skips registration silently for %s', async (_, flag) => {
    if (flag === undefined) {
      delete process.env.NEXT_PUBLIC_SERVICE_WORKER_ENABLED
    } else {
      process.env.NEXT_PUBLIC_SERVICE_WORKER_ENABLED = flag
    }
    const register = vi.fn()
    mockServiceWorkerContainer(register)

    await registerServiceWorker()

    expect(register).not.toHaveBeenCalled()
    expect(logger.info).not.toHaveBeenCalled()
    expect(logger.warn).not.toHaveBeenCalled()
  })

  it('catches a rejected registration (e.g. AbortError on unreachable sw.js) and logs it at info level', async () => {
    const abortError = new DOMException('Failed to register a ServiceWorker', 'AbortError')
    mockServiceWorkerContainer(vi.fn().mockRejectedValue(abortError))

    await expect(registerServiceWorker()).resolves.toBeUndefined()

    expect(logger.info).toHaveBeenCalledTimes(1)
    expect(logger.info).toHaveBeenCalledWith('Service worker registration failed', { error: abortError.message })
  })

  it('catches the TypeError when an in-app WebView registers an object with no addEventListener', async () => {
    mockServiceWorkerContainer(vi.fn().mockResolvedValue({}))

    await expect(registerServiceWorker()).resolves.toBeUndefined()

    expect(logger.info).toHaveBeenCalledTimes(1)
    expect(logger.info).toHaveBeenCalledWith('Service worker registration failed', {
      error: expect.stringContaining('addEventListener'),
    })
  })

  it('only attempts registration once even if called multiple times', async () => {
    const register = vi.fn().mockResolvedValue(registrationStub())
    mockServiceWorkerContainer(register)

    await registerServiceWorker()
    await registerServiceWorker()
    await registerServiceWorker()

    expect(register).toHaveBeenCalledTimes(1)
  })
})
