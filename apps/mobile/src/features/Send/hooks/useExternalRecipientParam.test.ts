import { act, renderHook } from '@/src/tests/test-utils'
import { INVALID_ADDRESS_MESSAGE } from '@/src/components/Camera/scannedAddress'
import { useExternalRecipientParam } from './useExternalRecipientParam'

const VALID_ADDRESS = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'

const mockActiveChain = jest.fn()
jest.mock('@/src/store/chains', () => ({
  ...jest.requireActual('@/src/store/chains'),
  selectActiveChain: () => mockActiveChain(),
}))

describe('useExternalRecipientParam', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockActiveChain.mockReturnValue({ chainId: '1', shortName: 'eth', chainName: 'Ethereum' })
  })

  it('does nothing without a scanned address', () => {
    const onAccept = jest.fn()
    const { result } = renderHook(() => useExternalRecipientParam(undefined, undefined, onAccept))

    expect(result.current).toEqual({ externalAddress: undefined, error: undefined, clearError: expect.any(Function) })
    expect(onAccept).not.toHaveBeenCalled()
  })

  it('accepts an address for the active network and marks it as external', () => {
    const onAccept = jest.fn()
    const { result } = renderHook(() => useExternalRecipientParam(`eth:${VALID_ADDRESS}`, '1', onAccept))

    expect(onAccept).toHaveBeenCalledWith(VALID_ADDRESS)
    expect(result.current.externalAddress).toBe(VALID_ADDRESS)
    expect(result.current.error).toBeUndefined()
  })

  it('rejects an address for another network without prefilling it', () => {
    const onAccept = jest.fn()
    const { result } = renderHook(() => useExternalRecipientParam(`gno:${VALID_ADDRESS}`, '1', onAccept))

    expect(onAccept).not.toHaveBeenCalled()
    expect(result.current.externalAddress).toBeUndefined()
    expect(result.current.error).toContain('gno')
  })

  it('reports an invalid address when the value is not an address', () => {
    const onAccept = jest.fn()
    const { result } = renderHook(() => useExternalRecipientParam('not-an-address', '1', onAccept))

    expect(onAccept).not.toHaveBeenCalled()
    expect(result.current.error).toBe(INVALID_ADDRESS_MESSAGE)
  })

  it('clears the error on request', () => {
    const onAccept = jest.fn()
    const { result } = renderHook(() => useExternalRecipientParam('not-an-address', '1', onAccept))

    act(() => result.current.clearError())

    expect(result.current.error).toBeUndefined()
  })

  it('checks the same address again when a new scan arrives', () => {
    const onAccept = jest.fn()
    let nonce = '1'
    const { rerender } = renderHook(() => useExternalRecipientParam(VALID_ADDRESS, nonce, onAccept))

    nonce = '2'
    rerender({})

    expect(onAccept).toHaveBeenCalledTimes(2)
  })

  it('keeps the accepted address when the network data reloads', () => {
    const onAccept = jest.fn()
    const { rerender } = renderHook(() => useExternalRecipientParam(VALID_ADDRESS, '1', onAccept))

    mockActiveChain.mockReturnValue({ chainId: '1', shortName: 'eth', chainName: 'Ethereum mainnet' })
    rerender({})

    expect(onAccept).toHaveBeenCalledTimes(1)
  })

  it('checks a rejected address again once the network has loaded', () => {
    mockActiveChain.mockReturnValue(undefined)
    const onAccept = jest.fn()
    const { result, rerender } = renderHook(() => useExternalRecipientParam(`eth:${VALID_ADDRESS}`, '1', onAccept))

    expect(result.current.error).toBe("Couldn't check the network of this address. Try again.")

    mockActiveChain.mockReturnValue({ chainId: '1', shortName: 'eth', chainName: 'Ethereum' })
    rerender({})

    expect(onAccept).toHaveBeenCalledWith(VALID_ADDRESS)
    expect(result.current.error).toBeUndefined()
  })
  it('does not prefill a rejected address once the user has dismissed its error', () => {
    mockActiveChain.mockReturnValue(undefined)
    const onAccept = jest.fn()
    const { result, rerender } = renderHook(() => useExternalRecipientParam(`eth:${VALID_ADDRESS}`, '1', onAccept))

    act(() => result.current.clearError())
    mockActiveChain.mockReturnValue({ chainId: '1', shortName: 'eth', chainName: 'Ethereum' })
    rerender({})

    expect(onAccept).not.toHaveBeenCalled()
    expect(result.current.error).toBeUndefined()
  })
})
