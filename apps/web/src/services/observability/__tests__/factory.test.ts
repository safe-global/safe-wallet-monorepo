describe('createObservabilityProvider', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
  })

  it('should return NoOpProvider when no providers are configured', async () => {
    vi.doMock('@/config/constants', async () => ({
      ...(await vi.importActual('@/config/constants')),
      DATADOG_RUM_APPLICATION_ID: '',
      DATADOG_RUM_CLIENT_TOKEN: '',
    }))

    const { createObservabilityProvider } = await import('../factory')
    const provider = createObservabilityProvider()

    expect(provider.name).toBe('NoOp')
  })

  it('should return DatadogProvider when Datadog RUM tokens are configured', async () => {
    vi.doMock('@/config/constants', async () => ({
      ...(await vi.importActual('@/config/constants')),
      DATADOG_RUM_APPLICATION_ID: 'abc123',
      DATADOG_RUM_CLIENT_TOKEN: 'pub123',
    }))

    const { createObservabilityProvider } = await import('../factory')
    const provider = createObservabilityProvider()

    expect(provider.name).toBe('Datadog')
  })
})
