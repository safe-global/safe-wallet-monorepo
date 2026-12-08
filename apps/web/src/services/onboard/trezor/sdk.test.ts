import { getTrezorSdk } from './sdk'

jest.mock('@trezor/connect-web', () => ({
  __esModule: true,
  default: {
    init: jest.fn().mockResolvedValue(undefined),
    dispose: jest.fn(),
  },
}))

const mockTrezorConnect = jest.requireMock('@trezor/connect-web').default as {
  init: jest.MockedFunction<(settings: unknown) => Promise<void>>
  dispose: jest.MockedFunction<() => void>
}

describe('getTrezorSdk', () => {
  afterEach(async () => {
    await (await getTrezorSdk()).disconnect()
    jest.clearAllMocks()
  })

  it('initializes Trezor Connect with the app name that Trezor Suite requires for its permission prompt', async () => {
    await getTrezorSdk()

    expect(mockTrezorConnect.init).toHaveBeenCalledTimes(1)
    expect(mockTrezorConnect.init).toHaveBeenCalledWith(
      expect.objectContaining({ manifest: expect.objectContaining({ appName: 'Safe{Wallet}' }) }),
    )
  })

  it('initializes Trezor Connect only once', async () => {
    await getTrezorSdk()
    await getTrezorSdk()

    expect(mockTrezorConnect.init).toHaveBeenCalledTimes(1)
  })
})
