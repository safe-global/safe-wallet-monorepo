import { loadLedgerTransport } from './ledger-transport'

const mockWebHidFactory = vi.fn()
const mockSpeculosFactory = vi.fn()
const mockSpeculosTransportFactory = vi.fn(() => mockSpeculosFactory)

vi.mock('@ledgerhq/device-transport-kit-web-hid', () => ({
  webHidTransportFactory: mockWebHidFactory,
  webHidIdentifier: 'WEB-HID',
}))
vi.mock('@ledgerhq/device-transport-kit-speculos', () => ({
  speculosTransportFactory: mockSpeculosTransportFactory,
  speculosIdentifier: 'SPECULOS',
}))

describe('loadLedgerTransport', () => {
  beforeEach(() => {
    mockSpeculosTransportFactory.mockClear()
  })

  it('uses WebHID when no emulator URL is set', async () => {
    const transport = await loadLedgerTransport('')

    expect(transport).toEqual({ factory: mockWebHidFactory, identifier: 'WEB-HID' })
    expect(mockSpeculosTransportFactory).not.toHaveBeenCalled()
  })

  it('uses the Speculos emulator at the given URL when an emulator URL is set', async () => {
    const transport = await loadLedgerTransport('http://localhost:5000')

    expect(transport).toEqual({ factory: mockSpeculosFactory, identifier: 'SPECULOS' })
    expect(mockSpeculosTransportFactory).toHaveBeenCalledWith('http://localhost:5000')
  })
})
