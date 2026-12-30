import type * as ConstantsModule from '@/config/constants'
import type { RumResourceEvent, RumEventDomainContext } from '@datadog/browser-rum'
import type { ObservedError } from '../../types'

const mockAddAction = vi.fn()
const mockAddError = vi.fn()
const mockInit = vi.fn()
const mockGetInitConfiguration = vi.fn()

vi.mock('@datadog/browser-rum', () => ({
  datadogRum: {
    init: (...args: unknown[]) => mockInit(...args),
    addAction: (...args: unknown[]) => mockAddAction(...args),
    addError: (...args: unknown[]) => mockAddError(...args),
    getInitConfiguration: (...args: unknown[]) => mockGetInitConfiguration(...args),
  },
}))

interface DatadogProviderInstance {
  name: string
  init: () => Promise<void>
  getLogger: () => {
    info: (message: string, context?: Record<string, unknown>) => void
    warn: (message: string, context?: Record<string, unknown>) => void
    error: (message: string, context?: Record<string, unknown>) => void
    debug: (message: string, context?: Record<string, unknown>) => void
  }
  captureError: (error: ObservedError) => void
}

type DatadogProviderConstructor = new () => DatadogProviderInstance

describe('DatadogProvider', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const mockDisabledDatadogConstants = (): void => {
    vi.doMock('@/config/constants', async () => {
      const actualConstants = await vi.importActual<typeof ConstantsModule>('@/config/constants')

      return {
        ...actualConstants,
        DATADOG_RUM_APPLICATION_ID: '',
        DATADOG_RUM_CLIENT_TOKEN: '',
      }
    })
  }

  const mockEnabledDatadogConstants = (): void => {
    vi.doMock('@/config/constants', async () => {
      const actualConstants = await vi.importActual<typeof ConstantsModule>('@/config/constants')

      return {
        ...actualConstants,
        DATADOG_RUM_APPLICATION_ID: 'test-app-id',
        DATADOG_RUM_CLIENT_TOKEN: 'test-client-token',
      }
    })
  }

  const mockE2EDatadogConstants = (): void => {
    vi.doMock('@/config/constants', async () => {
      const actualConstants = await vi.importActual<typeof ConstantsModule>('@/config/constants')

      return {
        ...actualConstants,
        DATADOG_RUM_APPLICATION_ID: 'test-app-id',
        DATADOG_RUM_CLIENT_TOKEN: 'test-client-token',
        IS_TEST_E2E: true,
      }
    })
  }

  const mockTracingEnabledDatadogConstants = (): void => {
    vi.doMock('@/config/constants', async () => {
      const actualConstants = await vi.importActual<typeof ConstantsModule>('@/config/constants')

      return {
        ...actualConstants,
        DATADOG_RUM_APPLICATION_ID: 'test-app-id',
        DATADOG_RUM_CLIENT_TOKEN: 'test-client-token',
        DATADOG_RUM_TRACING_ENABLED: true,
      }
    })
  }

  const getInitConfig = (): Record<string, unknown> => {
    expect(mockInit).toHaveBeenCalledTimes(1)
    const [config] = mockInit.mock.calls[0] as [Record<string, unknown>]
    return config
  }

  const importProvider = async () => {
    const { DatadogProvider } = await import('../datadog')
    return DatadogProvider as unknown as DatadogProviderConstructor
  }

  const createInitializedProvider = async (): Promise<DatadogProviderInstance> => {
    mockEnabledDatadogConstants()
    mockGetInitConfiguration.mockReturnValue(undefined)
    const Provider = await importProvider()
    const provider = new Provider()
    await provider.init()
    return provider
  }

  it('should have correct name', async () => {
    mockDisabledDatadogConstants()
    const Provider = (await import('../datadog')).DatadogProvider as DatadogProviderConstructor
    const provider = new Provider()
    expect(provider.name).toBe('Datadog')
  })

  it('should not throw when initializing', async () => {
    mockDisabledDatadogConstants()
    const Provider = await importProvider()
    const provider = new Provider()
    await expect(provider.init()).resolves.not.toThrow()
  })

  it('should return logger with all methods', async () => {
    mockDisabledDatadogConstants()
    const Provider = (await import('../datadog')).DatadogProvider as DatadogProviderConstructor
    const provider = new Provider()
    const logger = provider.getLogger()

    expect(logger).toBeDefined()
    expect(typeof logger.info).toBe('function')
    expect(typeof logger.warn).toBe('function')
    expect(typeof logger.error).toBe('function')
    expect(typeof logger.debug).toBe('function')
  })

  it('should not throw when calling logger methods before initialization', async () => {
    mockDisabledDatadogConstants()
    const Provider = (await import('../datadog')).DatadogProvider as DatadogProviderConstructor
    const provider = new Provider()
    const logger = provider.getLogger()

    expect(() => logger.info('test')).not.toThrow()
    expect(() => logger.warn('test')).not.toThrow()
    expect(() => logger.error('test')).not.toThrow()
    expect(() => logger.debug('test')).not.toThrow()
  })

  it('should not call datadogRum methods before initialization', async () => {
    mockDisabledDatadogConstants()
    const Provider = (await import('../datadog')).DatadogProvider as DatadogProviderConstructor
    const provider = new Provider()
    const logger = provider.getLogger()

    logger.info('test')
    logger.warn('test')
    logger.error('test')
    logger.debug('test')
    provider.captureError({ error: new Error('test'), isUserFacing: true })

    expect(mockAddAction).not.toHaveBeenCalled()
    expect(mockAddError).not.toHaveBeenCalled()
  })

  it('should not throw when calling captureError before initialization', async () => {
    mockDisabledDatadogConstants()
    const Provider = (await import('../datadog')).DatadogProvider as DatadogProviderConstructor
    const provider = new Provider()
    const error = new Error('test error')

    expect(() => provider.captureError({ error, isUserFacing: true })).not.toThrow()
  })

  it('should handle logger methods with context', async () => {
    mockDisabledDatadogConstants()
    const Provider = (await import('../datadog')).DatadogProvider as DatadogProviderConstructor
    const provider = new Provider()
    const logger = provider.getLogger()
    const context = { key: 'value' }

    expect(() => logger.info('test', context)).not.toThrow()
    expect(() => logger.warn('test', context)).not.toThrow()
    expect(() => logger.error('test', context)).not.toThrow()
    expect(() => logger.debug('test', context)).not.toThrow()
  })

  it('should handle captureError with tags', async () => {
    mockDisabledDatadogConstants()
    const Provider = (await import('../datadog')).DatadogProvider as DatadogProviderConstructor
    const provider = new Provider()
    const error = new Error('test error')
    const tags = { componentStack: 'test' }

    expect(() => provider.captureError({ error, isUserFacing: true, tags })).not.toThrow()
  })

  describe('E2E test builds', () => {
    it('should report Datadog as disabled even when credentials are present', async () => {
      mockE2EDatadogConstants()
      const { isDatadogEnabled } = await import('../datadog')

      expect(isDatadogEnabled).toBe(false)
    })

    it('should not initialize the RUM SDK', async () => {
      mockE2EDatadogConstants()
      mockGetInitConfiguration.mockReturnValue(undefined)
      const Provider = await importProvider()

      await new Provider().init()

      expect(mockInit).not.toHaveBeenCalled()
    })

    it('should not send events through the logger or captureError', async () => {
      mockE2EDatadogConstants()
      mockGetInitConfiguration.mockReturnValue(undefined)
      const Provider = await importProvider()
      const provider = new Provider()
      await provider.init()

      provider.getLogger().error('e2e error')
      provider.captureError({ error: new Error('e2e error'), isUserFacing: true })

      expect(mockAddError).not.toHaveBeenCalled()
      expect(mockAddAction).not.toHaveBeenCalled()
    })
  })

  // One case per branch of the DATADOG_RUM_TRACING_ENABLED spread in init().
  // Each asserts the SDK v7 default pinned back to v6 on that path — the
  // reasoning for both pins lives in datadog.ts.
  describe('init configuration', () => {
    it('pins the action-name privacy default and sends no tracing options when tracing is off', async () => {
      mockEnabledDatadogConstants()
      mockGetInitConfiguration.mockReturnValue(undefined)
      const Provider = await importProvider()

      await new Provider().init()

      const config = getInitConfig()
      expect(config.enablePrivacyForActionName).toBe(false)
      expect(config).not.toHaveProperty('propagateTraceBaggage')
      expect(config).not.toHaveProperty('allowedTracingUrls')
    })

    it('sends the gateway tracing options without trace baggage when tracing is on', async () => {
      mockTracingEnabledDatadogConstants()
      mockGetInitConfiguration.mockReturnValue(undefined)
      const Provider = await importProvider()

      await new Provider().init()

      const config = getInitConfig()
      expect(config.allowedTracingUrls).toHaveLength(2)
      expect(config.propagateTraceBaggage).toBe(false)
    })

    it('should, when initialized, start without tracking consent', async () => {
      mockEnabledDatadogConstants()
      mockGetInitConfiguration.mockReturnValue(undefined)
      const Provider = await importProvider()

      await new Provider().init()

      expect(getInitConfig().trackingConsent).toBe('not-granted')
    })
  })

  describe('after initialization', () => {
    it('should call addAction with level info for logger.info', async () => {
      const provider = await createInitializedProvider()
      const logger = provider.getLogger()

      logger.info('info message', { extra: 'data' })

      expect(mockAddAction).toHaveBeenCalledWith('info message', { level: 'info', extra: 'data' })
    })

    it('should call addAction with level warn for logger.warn', async () => {
      const provider = await createInitializedProvider()
      const logger = provider.getLogger()

      logger.warn('warn message', { extra: 'data' })

      expect(mockAddAction).toHaveBeenCalledWith('warn message', { level: 'warn', extra: 'data' })
    })

    it('should call addAction with level debug for logger.debug', async () => {
      const provider = await createInitializedProvider()
      const logger = provider.getLogger()

      logger.debug('debug message')

      expect(mockAddAction).toHaveBeenCalledWith('debug message', { level: 'debug' })
    })

    it('should call addError with Error object for logger.error', async () => {
      const provider = await createInitializedProvider()
      const logger = provider.getLogger()

      logger.error('error message', { extra: 'data' })

      expect(mockAddError).toHaveBeenCalledWith(expect.objectContaining({ message: 'error message' }), {
        extra: 'data',
      })
    })

    it('should call addError for a user-facing captureError', async () => {
      const provider = await createInitializedProvider()
      const error = new Error('captured error')
      const tags = { componentStack: 'test' }

      provider.captureError({ error, isUserFacing: true, tags })

      expect(mockAddError).toHaveBeenCalledWith(error, tags)
    })

    it('does not call addError for a non-user-facing captureError (kept off the SLO)', async () => {
      const provider = await createInitializedProvider()
      const error = new Error('background error')

      provider.captureError({ error, isUserFacing: false, tags: { code: 601 } })

      expect(mockAddError).not.toHaveBeenCalled()
    })
  })

  describe('filterRumEvent', () => {
    const buildErrorEvent = (overrides: Record<string, unknown> = {}): any => ({
      type: 'error',
      error: { message: 'something broke', stack: '', ...overrides },
    })

    it('passes non-error events through', async () => {
      const { filterRumEvent } = await import('../datadog')
      expect(filterRumEvent({ type: 'view' } as any, {} as any)).toBe(true)
      expect(filterRumEvent({ type: 'action' } as any, {} as any)).toBe(true)
      expect(filterRumEvent({ type: 'resource' } as any, {} as any)).toBe(true)
    })

    const resourceContext = {} as RumEventDomainContext

    const buildResourceEvent = (url: string, status_code: number): RumResourceEvent =>
      ({ type: 'resource', resource: { url, status_code } }) as unknown as RumResourceEvent

    const SAFE_ADDRESS = '0x245C153cBa7b65d01706B09a30dEf30190Da1878'
    const OUTREACH_BASE = `https://safe-client.safe.global/v1/targeted-messaging/outreaches/5/chains/1/safes/${SAFE_ADDRESS}`

    it('drops expected 404s from the targeted-messaging outreaches endpoint', async () => {
      const { filterRumEvent } = await import('../datadog')
      expect(filterRumEvent(buildResourceEvent(OUTREACH_BASE, 404), resourceContext)).toBe(false)
    })

    it('keeps genuine failures (429, 500) on the same endpoint', async () => {
      const { filterRumEvent } = await import('../datadog')
      expect(filterRumEvent(buildResourceEvent(OUTREACH_BASE, 429), resourceContext)).toBe(true)
      expect(filterRumEvent(buildResourceEvent(OUTREACH_BASE, 500), resourceContext)).toBe(true)
    })

    it('keeps 404s on sibling outreaches operations (e.g. signer submissions)', async () => {
      const { filterRumEvent } = await import('../datadog')
      // The real submissions URL nests under the same outreaches/chains/safes
      // prefix, so an unanchored prefix match would swallow it too.
      const url = `${OUTREACH_BASE}/signers/${SAFE_ADDRESS}/submissions`
      expect(filterRumEvent(buildResourceEvent(url, 404), resourceContext)).toBe(true)
    })

    describe('CGW contract metadata', () => {
      const CONTRACT_URL = `https://safe-client.safe.global/v1/chains/1/contracts/${SAFE_ADDRESS}`

      it('drops expected 404s when CGW has no metadata for the address', async () => {
        const { filterRumEvent } = await import('../datadog')
        expect(filterRumEvent(buildResourceEvent(CONTRACT_URL, 404), resourceContext)).toBe(false)
      })

      it('keeps genuine failures on the same endpoint', async () => {
        const { filterRumEvent } = await import('../datadog')
        expect(filterRumEvent(buildResourceEvent(CONTRACT_URL, 429), resourceContext)).toBe(true)
        expect(filterRumEvent(buildResourceEvent(CONTRACT_URL, 500), resourceContext)).toBe(true)
      })
    })

    describe('transaction queue and history', () => {
      const TXS_BASE = `https://safe-client.safe.global/v1/chains/1/safes/${SAFE_ADDRESS}/transactions`

      it('drops 404s for a Safe CGW does not know', async () => {
        const { filterRumEvent } = await import('../datadog')
        expect(filterRumEvent(buildResourceEvent(`${TXS_BASE}/queued`, 404), resourceContext)).toBe(false)
        expect(filterRumEvent(buildResourceEvent(`${TXS_BASE}/history`, 404), resourceContext)).toBe(false)
      })

      it('drops 404s on a paginated page URL', async () => {
        const { filterRumEvent } = await import('../datadog')
        const url = `${TXS_BASE}/history?cursor=limit%3D20%26offset%3D20`
        expect(filterRumEvent(buildResourceEvent(url, 404), resourceContext)).toBe(false)
      })

      it('keeps throttling, legal, malformed-request and gateway failures', async () => {
        const { filterRumEvent } = await import('../datadog')
        // 429 is the single largest non-2xx bucket on these routes and is a
        // real capacity signal; 422 means we sent a malformed request; 451 and
        // 5xx are gateway-side. None of them are expected operation.
        for (const status of [422, 429, 451, 500, 502, 503]) {
          expect(filterRumEvent(buildResourceEvent(`${TXS_BASE}/history`, status), resourceContext)).toBe(true)
          expect(filterRumEvent(buildResourceEvent(`${TXS_BASE}/queued`, status), resourceContext)).toBe(true)
        }
      })

      it('keeps 404s on other routes under the same Safe', async () => {
        const { filterRumEvent } = await import('../datadog')
        const url = `https://safe-client.safe.global/v1/chains/1/safes/${SAFE_ADDRESS}/messages`
        expect(filterRumEvent(buildResourceEvent(url, 404), resourceContext)).toBe(true)
      })
    })

    describe('a single message by hash', () => {
      const MESSAGE_HASH = `0x${'ab'.repeat(32)}`
      const MESSAGE_URL = `https://safe-client.safe.global/v1/chains/1/messages/${MESSAGE_HASH}`

      it('drops 404s for a message CGW does not know', async () => {
        const { filterRumEvent } = await import('../datadog')
        expect(filterRumEvent(buildResourceEvent(MESSAGE_URL, 404), resourceContext)).toBe(false)
      })

      it('keeps genuine failures on the same endpoint', async () => {
        const { filterRumEvent } = await import('../datadog')
        expect(filterRumEvent(buildResourceEvent(MESSAGE_URL, 429), resourceContext)).toBe(true)
        expect(filterRumEvent(buildResourceEvent(MESSAGE_URL, 500), resourceContext)).toBe(true)
      })

      it('keeps 404s on the sibling signatures route', async () => {
        const { filterRumEvent } = await import('../datadog')
        const url = `${MESSAGE_URL}/signatures`
        expect(filterRumEvent(buildResourceEvent(url, 404), resourceContext)).toBe(true)
      })
    })

    describe('relays remaining', () => {
      const RELAY_URL = `https://safe-client.safe.global/v1/chains/1/relay/${SAFE_ADDRESS}`

      it('drops the expected 403 when no safeTxHash is quoted', async () => {
        const { filterRumEvent } = await import('../datadog')
        expect(filterRumEvent(buildResourceEvent(RELAY_URL, 403), resourceContext)).toBe(false)
        expect(filterRumEvent(buildResourceEvent(`${RELAY_URL}?safeTxHash=`, 403), resourceContext)).toBe(false)
      })

      it('keeps genuine failures on the same endpoint', async () => {
        const { filterRumEvent } = await import('../datadog')
        expect(filterRumEvent(buildResourceEvent(RELAY_URL, 404), resourceContext)).toBe(true)
        expect(filterRumEvent(buildResourceEvent(RELAY_URL, 500), resourceContext)).toBe(true)
      })

      it('keeps 403s on the sibling relay status route', async () => {
        const { filterRumEvent } = await import('../datadog')
        const url = 'https://safe-client.safe.global/v1/chains/1/relay/status/task-123'
        expect(filterRumEvent(buildResourceEvent(url, 403), resourceContext)).toBe(true)
      })
    })

    it('keeps 404s from other endpoints', async () => {
      const { filterRumEvent } = await import('../datadog')
      const event = buildResourceEvent(`https://safe-client.safe.global/v1/chains/1/safes/${SAFE_ADDRESS}`, 404)
      expect(filterRumEvent(event, resourceContext)).toBe(true)
    })

    it('keeps every filtered route on a status it does not list', async () => {
      const { filterRumEvent } = await import('../datadog')
      const CGW = 'https://safe-client.safe.global/v1'
      const routes = [
        OUTREACH_BASE,
        `${CGW}/chains/1/contracts/${SAFE_ADDRESS}`,
        `${CGW}/chains/1/relay/${SAFE_ADDRESS}`,
        `${CGW}/chains/1/safes/${SAFE_ADDRESS}/transactions/history`,
        `${CGW}/chains/1/safes/${SAFE_ADDRESS}/transactions/queued`,
        `${CGW}/chains/1/messages/0x${'ab'.repeat(32)}`,
      ]

      for (const url of routes) {
        for (const status of [400, 401, 408, 502]) {
          expect(filterRumEvent(buildResourceEvent(url, status), resourceContext)).toBe(true)
        }
      }
    })

    it('keeps resource events missing url or status_code', async () => {
      const { filterRumEvent } = await import('../datadog')
      const noResource = { type: 'resource', resource: {} } as unknown as RumResourceEvent
      const noStatus = buildResourceEvent(OUTREACH_BASE, undefined as unknown as number)
      expect(filterRumEvent(noResource, resourceContext)).toBe(true)
      expect(filterRumEvent(noStatus, resourceContext)).toBe(true)
    })

    it('keeps application errors', async () => {
      const { filterRumEvent } = await import('../datadog')
      const event = buildErrorEvent({
        stack: 'at foo (https://app.safe.global/_next/static/chunks/main.js:1:1)',
      })
      expect(filterRumEvent(event, {} as any)).toBe(true)
    })

    it('drops errors whose stack points at a chrome extension', async () => {
      const { filterRumEvent } = await import('../datadog')
      const event = buildErrorEvent({
        stack: 'at wallet (chrome-extension://abcdefg/inject.js:12:5)',
      })
      expect(filterRumEvent(event, {} as any)).toBe(false)
    })

    it('drops errors whose stack points at a firefox extension', async () => {
      const { filterRumEvent } = await import('../datadog')
      const event = buildErrorEvent({
        stack: 'at provider (moz-extension://uuid/content.js:5:9)',
      })
      expect(filterRumEvent(event, {} as any)).toBe(false)
    })

    it('drops errors whose raw Error stack (from context) points at an extension', async () => {
      const { filterRumEvent } = await import('../datadog')
      const event = buildErrorEvent()
      const rawError = Object.assign(new Error('x'), { stack: 'safari-web-extension://abc/x.js:1:1' })
      expect(filterRumEvent(event, { error: rawError } as any)).toBe(false)
    })

    it('keeps errors when context.error is not an Error instance', async () => {
      const { filterRumEvent } = await import('../datadog')
      const event = buildErrorEvent({ stack: 'at foo (https://app.safe.global/x.js:1:1)' })
      expect(filterRumEvent(event, { error: 'some string' } as any)).toBe(true)
      expect(filterRumEvent(event, { error: undefined } as any)).toBe(true)
    })

    it('drops known browser noise messages', async () => {
      const { filterRumEvent } = await import('../datadog')
      for (const message of [
        'ResizeObserver loop completed with undelivered notifications',
        'ResizeObserver loop limit exceeded',
        'Non-Error promise rejection captured with value: null',
        'Script error.',
      ]) {
        expect(filterRumEvent(buildErrorEvent({ message }), {} as any)).toBe(false)
      }
    })

    it('drops errors auto-captured from console.error (source=console)', async () => {
      const { filterRumEvent } = await import('../datadog')
      const event = buildErrorEvent({
        source: 'console',
        message: 'Failed to copy address: PermissionDenied',
        stack: 'at copy (https://app.safe.global/_next/static/chunks/main.js:1:1)',
      })
      expect(filterRumEvent(event, {} as any)).toBe(false)
    })

    describe('third-party eval() blocked by CSP (WA-2952)', () => {
      it('drops an EvalError regardless of source, message or vendor stack', async () => {
        const { filterRumEvent } = await import('../datadog')
        for (const source of ['source', 'console', undefined]) {
          const event = buildErrorEvent({
            type: 'EvalError',
            source,
            message:
              "EvalError: Refused to evaluate a string as JavaScript because 'unsafe-eval' is not an allowed source of script in the following Content Security Policy directive: \"script-src 'self'\".",
            stack: 'at eval (https://www.googletagmanager.com/gtm.js:1:1)',
          })
          expect(filterRumEvent(event, {} as any)).toBe(false)
        }
      })

      it('keeps a plain Error whose message merely mentions eval', async () => {
        const { filterRumEvent } = await import('../datadog')
        const event = buildErrorEvent({
          type: 'Error',
          source: 'source',
          message: "Refused to evaluate a string as JavaScript because 'unsafe-eval' is not allowed",
          stack: 'at foo (https://app.safe.global/_next/static/chunks/main.js:1:1)',
        })
        expect(filterRumEvent(event, {} as any)).toBe(true)
      })

      it('keeps other reserved-name errors (TypeError, RangeError) unaffected', async () => {
        const { filterRumEvent } = await import('../datadog')
        for (const type of ['TypeError', 'RangeError', undefined]) {
          const event = buildErrorEvent({
            type,
            source: 'source',
            message: 'Boom',
            stack: 'at handler (https://app.safe.global/_next/static/chunks/main.js:1:1)',
          })
          expect(filterRumEvent(event, {} as any)).toBe(true)
        }
      })

      it('keeps an EvalError whose stack points at our own bundle (surfaced, not silenced)', async () => {
        const { filterRumEvent } = await import('../datadog')
        const event = buildErrorEvent({
          type: 'EvalError',
          source: 'source',
          message: "EvalError: Refused to evaluate a string as JavaScript because 'unsafe-eval' is not allowed",
          stack: 'at foo (https://app.safe.global/_next/static/chunks/main-abc123.js:1:1)',
        })
        expect(filterRumEvent(event, {} as any)).toBe(true)
      })

      it('drops an EvalError with no stack at all (defaults to third-party)', async () => {
        const { filterRumEvent } = await import('../datadog')
        const event = buildErrorEvent({
          type: 'EvalError',
          source: 'source',
          message: 'EvalError',
          stack: undefined,
        })
        expect(filterRumEvent(event, {} as any)).toBe(false)
      })
    })

    it('drops errors auto-captured from the Browser Reporting API (source=report)', async () => {
      const { filterRumEvent } = await import('../datadog')
      const event = buildErrorEvent({
        source: 'report',
        message: "csp_violation: 'eval' blocked by 'script-src' directive",
      })
      expect(filterRumEvent(event, {} as any)).toBe(false)
    })

    it('keeps errors from user-impacting sources (unhandled exceptions, network, custom)', async () => {
      const { filterRumEvent } = await import('../datadog')
      for (const source of ['source', 'network', 'custom', undefined]) {
        const event = buildErrorEvent({
          source,
          message: 'Boom',
          stack: 'at handler (https://app.safe.global/_next/static/chunks/main.js:1:1)',
        })
        expect(filterRumEvent(event, {} as any)).toBe(true)
      }
    })

    describe('user-driven outcomes (WA-2950)', () => {
      it('reclassifies unhandled WalletConnect TTL expiries as warn actions instead of errors', async () => {
        const { filterRumEvent } = await import('../datadog')
        for (const message of ['Request expired. Please try again.', 'Proposal expired']) {
          const event = buildErrorEvent({ source: 'source', message })
          expect(filterRumEvent(event, {} as any)).toBe(false)
          expect(mockAddAction).toHaveBeenCalledWith(
            message,
            expect.objectContaining({ level: 'info', error_type: 'expired' }),
          )
        }
      })

      it('reclassifies unhandled user rejections as warn actions instead of errors', async () => {
        const { filterRumEvent } = await import('../datadog')
        for (const message of ['Rejected', 'Error: Rejected', 'User rejected.']) {
          const event = buildErrorEvent({ source: 'source', message })
          expect(filterRumEvent(event, {} as any)).toBe(false)
          expect(mockAddAction).toHaveBeenCalledWith(
            message,
            expect.objectContaining({ level: 'info', error_type: 'user_rejected' }),
          )
        }
      })

      it('keeps errors that merely contain the word rejected', async () => {
        const { filterRumEvent } = await import('../datadog')
        const event = buildErrorEvent({
          source: 'source',
          message: 'Transaction rejected by guard module',
          stack: 'at handler (https://app.safe.global/_next/static/chunks/main.js:1:1)',
        })
        expect(filterRumEvent(event, {} as any)).toBe(true)
        expect(mockAddAction).not.toHaveBeenCalled()
      })
    })
  })
})
