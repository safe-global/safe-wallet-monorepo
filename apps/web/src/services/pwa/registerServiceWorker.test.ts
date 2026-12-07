import { registerServiceWorker, __resetRegisterServiceWorkerForTests } from './registerServiceWorker'

jest.mock('@/services/observability', () => ({
  logger: {
    debug: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
  },
}))

const { logger } = jest.requireMock('@/services/observability') as { logger: { info: jest.Mock; warn: jest.Mock } }

const registrationStub = () => ({ installing: null, waiting: null, active: null, addEventListener: jest.fn() })

describe('registerServiceWorker', () => {
  const originalServiceWorker = (navigator as unknown as { serviceWorker?: unknown }).serviceWorker
  const originalCaches = (window as unknown as { caches?: unknown }).caches

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SERVICE_WORKER_ENABLED = 'true'
    Object.defineProperty(window, 'caches', { value: {}, configurable: true })
  })

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_SERVICE_WORKER_ENABLED
    jest.clearAllMocks()
    __resetRegisterServiceWorkerForTests()
    Object.defineProperty(navigator, 'serviceWorker', { value: originalServiceWorker, configurable: true })
    Object.defineProperty(window, 'caches', { value: originalCaches, configurable: true })
  })

  const mockServiceWorkerContainer = (register: jest.Mock) => {
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { register, controller: null, addEventListener: jest.fn() },
      configurable: true,
    })
  }

  it('registers /sw.js at the root scope', async () => {
    const register = jest.fn().mockResolvedValue(registrationStub())
    mockServiceWorkerContainer(register)

    await registerServiceWorker()

    expect(register).toHaveBeenCalledTimes(1)
    expect(register).toHaveBeenCalledWith(`${window.location.origin}/sw.js`, { scope: '/' })
    expect(logger.info).not.toHaveBeenCalled()
    expect(logger.warn).not.toHaveBeenCalled()
  })

  it('does nothing when serviceWorker is not supported (e.g. some private-browsing modes)', async () => {
    // `'serviceWorker' in navigator` is a key check, so "unsupported" means deleting the property.
    delete (navigator as unknown as { serviceWorker?: unknown }).serviceWorker

    await expect(registerServiceWorker()).resolves.toBeUndefined()

    expect(logger.info).not.toHaveBeenCalled()
  })

  it.each([
    ['dev and E2E builds, which emit no sw.js', 'false'],
    ['a build without the flag', undefined],
  ])('skips registration silently for %s', async (_, flag) => {
    if (flag === undefined) delete process.env.NEXT_PUBLIC_SERVICE_WORKER_ENABLED
    else process.env.NEXT_PUBLIC_SERVICE_WORKER_ENABLED = flag
    const register = jest.fn()
    mockServiceWorkerContainer(register)

    await registerServiceWorker()

    expect(register).not.toHaveBeenCalled()
    expect(logger.info).not.toHaveBeenCalled()
    expect(logger.warn).not.toHaveBeenCalled()
  })

  it('catches a rejected registration (e.g. AbortError on unreachable sw.js) and logs it at info level', async () => {
    const abortError = new DOMException('Failed to register a ServiceWorker', 'AbortError')
    mockServiceWorkerContainer(jest.fn().mockRejectedValue(abortError))

    await expect(registerServiceWorker()).resolves.toBeUndefined()

    expect(logger.info).toHaveBeenCalledTimes(1)
    expect(logger.info).toHaveBeenCalledWith('Service worker registration failed', { error: abortError.message })
  })

  it('catches the TypeError from a WebView stub registration and logs it at info level', async () => {
    // In-app WebViews resolve register() with an object that has no addEventListener.
    mockServiceWorkerContainer(jest.fn().mockResolvedValue({}))

    await expect(registerServiceWorker()).resolves.toBeUndefined()

    expect(logger.info).toHaveBeenCalledTimes(1)
    expect(logger.info).toHaveBeenCalledWith('Service worker registration failed', {
      error: expect.stringContaining('addEventListener'),
    })
  })

  it('only attempts registration once even if called multiple times', async () => {
    const register = jest.fn().mockResolvedValue(registrationStub())
    mockServiceWorkerContainer(register)

    await registerServiceWorker()
    await registerServiceWorker()
    await registerServiceWorker()

    expect(register).toHaveBeenCalledTimes(1)
  })
})
