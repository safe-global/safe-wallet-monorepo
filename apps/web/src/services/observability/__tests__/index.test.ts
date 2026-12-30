describe('Observability Module', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
  })

  describe('initObservability', () => {
    it('should call provider.init() on client-side', async () => {
      const mockProvider = {
        name: 'Mock',
        init: vi.fn().mockResolvedValue(undefined),
        getLogger: vi.fn(() => ({
          info: vi.fn(),
          warn: vi.fn(),
          error: vi.fn(),
          debug: vi.fn(),
        })),
        captureError: vi.fn(),
      }

      vi.doMock('../factory', () => ({
        createObservabilityProvider: vi.fn(() => mockProvider),
      }))

      const { initObservability } = await import('../index')
      initObservability()

      expect(mockProvider.init).toHaveBeenCalledTimes(1)
    })

    it('should handle initialization errors gracefully', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      const initError = new Error('init failed')

      const mockProvider = {
        name: 'Mock',
        init: vi.fn().mockRejectedValue(initError),
        getLogger: vi.fn(() => ({
          info: vi.fn(),
          warn: vi.fn(),
          error: vi.fn(),
          debug: vi.fn(),
        })),
        captureError: vi.fn(),
      }

      vi.doMock('../factory', () => ({
        createObservabilityProvider: vi.fn(() => mockProvider),
      }))

      const { initObservability } = await import('../index')
      initObservability()

      // Wait for promise rejection to be handled
      await new Promise((resolve) => setTimeout(resolve, 10))

      expect(consoleErrorSpy).toHaveBeenCalledWith('Failed to initialize observability provider:', initError)

      consoleErrorSpy.mockRestore()
    })
  })

  describe('captureError', () => {
    it('should delegate to provider', async () => {
      const mockProvider = {
        name: 'Mock',
        init: vi.fn(),
        getLogger: vi.fn(() => ({
          info: vi.fn(),
          warn: vi.fn(),
          error: vi.fn(),
          debug: vi.fn(),
        })),
        captureError: vi.fn(),
      }

      vi.doMock('../factory', () => ({
        createObservabilityProvider: vi.fn(() => mockProvider),
      }))

      const { captureError } = await import('../index')
      const observed = {
        error: new Error('test error'),
        isUserFacing: true,
        code: 100,
        tags: { componentStack: 'Component Stack' },
      }

      captureError(observed)

      expect(mockProvider.captureError).toHaveBeenCalledWith(observed)
    })
  })

  describe('captureRenderError', () => {
    it('reports a render error as user facing with its component stack', async () => {
      const mockProvider = {
        name: 'Mock',
        init: vi.fn(),
        getLogger: vi.fn(() => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() })),
        captureError: vi.fn(),
      }

      vi.doMock('../factory', () => ({
        createObservabilityProvider: vi.fn(() => mockProvider),
      }))

      const { captureRenderError } = await import('../index')
      const error = new Error('render error')

      captureRenderError(error, 'Component Stack')

      expect(mockProvider.captureError).toHaveBeenCalledWith({
        error,
        isUserFacing: true,
        tags: { componentStack: 'Component Stack' },
      })
    })
  })

  describe('provider injection', () => {
    const makeMockProvider = (name: string) => ({
      name,
      init: vi.fn().mockResolvedValue(undefined),
      getLogger: vi.fn(() => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() })),
      captureError: vi.fn(),
    })

    it('fully replaces the default provider with consumer-provided providers', async () => {
      const defaultProvider = makeMockProvider('Default')
      const injected = makeMockProvider('Injected')

      vi.doMock('../factory', () => ({
        createObservabilityProvider: vi.fn(() => defaultProvider),
      }))

      const { initObservability, captureError } = await import('../index')
      initObservability([injected])

      expect(injected.init).toHaveBeenCalledTimes(1)
      expect(defaultProvider.init).not.toHaveBeenCalled()

      const observed = { error: new Error('boom'), isUserFacing: true }
      captureError(observed)
      expect(injected.captureError).toHaveBeenCalledWith(observed)
      expect(defaultProvider.captureError).not.toHaveBeenCalled()
    })

    it('fans errors out to every injected provider', async () => {
      const provider1 = makeMockProvider('One')
      const provider2 = makeMockProvider('Two')

      vi.doMock('../factory', () => ({
        createObservabilityProvider: vi.fn(() => makeMockProvider('Default')),
      }))

      const { initObservability, captureError } = await import('../index')
      initObservability([provider1, provider2])

      const observed = { error: new Error('Code 601'), isUserFacing: false, code: 601 }
      captureError(observed)

      expect(provider1.captureError).toHaveBeenCalledWith(observed)
      expect(provider2.captureError).toHaveBeenCalledWith(observed)
    })
  })

  describe('logger', () => {
    it('should delegate all logger methods to provider', async () => {
      const mockLogger = {
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
        debug: vi.fn(),
      }

      const mockProvider = {
        name: 'Mock',
        init: vi.fn(),
        getLogger: vi.fn(() => mockLogger),
        captureError: vi.fn(),
      }

      vi.doMock('../factory', () => ({
        createObservabilityProvider: vi.fn(() => mockProvider),
      }))

      const { logger } = await import('../index')

      logger.info('info message', { key: 'value' })
      logger.warn('warn message')
      logger.error('error message', { error: 'details' })
      logger.debug('debug message')

      expect(mockLogger.info).toHaveBeenCalledWith('info message', { key: 'value' })
      expect(mockLogger.warn).toHaveBeenCalledWith('warn message')
      expect(mockLogger.error).toHaveBeenCalledWith('error message', { error: 'details' })
      expect(mockLogger.debug).toHaveBeenCalledWith('debug message')
    })
  })
})
