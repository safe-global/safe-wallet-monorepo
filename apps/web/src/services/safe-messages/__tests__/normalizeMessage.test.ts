import type { MockedFunction } from 'vitest'
import { normalizeTypedData } from '@safe-global/utils/utils/web3'
import { Errors, logError } from '@/services/exceptions'
import { normalizeMessageForDisplay } from '../normalizeMessage'

vi.mock('@safe-global/utils/utils/web3', async () => ({
  ...(await vi.importActual('@safe-global/utils/utils/web3')),
  normalizeTypedData: vi.fn(),
}))

vi.mock('@/services/exceptions', async () => ({
  ...(await vi.importActual('@/services/exceptions')),
  logError: vi.fn(),
}))

const mockedNormalizeTypedData = normalizeTypedData as MockedFunction<typeof normalizeTypedData>

const typedMessage = {
  domain: { name: 'Safe', chainId: '1' },
  types: { EIP712Domain: [{ name: 'name', type: 'string' }], Msg: [{ name: 'value', type: 'string' }] },
  primaryType: 'Msg',
  message: { value: 'hello' },
}

describe('normalizeMessageForDisplay', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns the normalized message', () => {
    const normalized = { ...typedMessage, domain: { ...typedMessage.domain, chainId: 1 } }
    mockedNormalizeTypedData.mockReturnValue(normalized as never)

    expect(normalizeMessageForDisplay(typedMessage as never)).toBe(normalized)
    expect(logError).not.toHaveBeenCalled()
  })

  it('reports a message it cannot normalize and falls back to the raw message', () => {
    const error = new Error('Unsupported type')
    mockedNormalizeTypedData.mockImplementation(() => {
      throw error
    })

    expect(normalizeMessageForDisplay(typedMessage as never)).toBe(typedMessage)
    expect(logError).toHaveBeenCalledWith(Errors._809, error)
  })
})
