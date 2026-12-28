import { AbiCoder, Interface, type JsonRpcProvider } from 'ethers'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { getRpcErrorContext } from '@/hooks/wallets/rpcEndpointInfo'
import { logError } from '@/services/exceptions'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { SET_GUARD_SELECTOR } from '../../public/services/guardExit'
import { readSetterPolicy } from '../readSetterPolicy'

jest.mock('@/services/exceptions', () => ({ logError: jest.fn() }))

const GET_POLICY = new Interface(['function getPolicy(address,address,bytes,uint8)'])

const request = {
  guardAddress: fakerChecksummedAddress(),
  safeAddress: fakerChecksummedAddress(),
  setterSelector: SET_GUARD_SELECTOR,
}

describe('readSetterPolicy', () => {
  beforeEach(() => jest.clearAllMocks())

  it('should return the policy that the guard applies to the call of the Safe to itself', async () => {
    const policy = fakerChecksummedAddress()
    const call = jest.fn().mockResolvedValue(AbiCoder.defaultAbiCoder().encode(['uint256', 'address'], [0, policy]))
    const provider = { call } as unknown as JsonRpcProvider

    await expect(readSetterPolicy(provider, request)).resolves.toBe(policy)
    expect(call).toHaveBeenCalledWith({
      to: request.guardAddress,
      data: GET_POLICY.encodeFunctionData('getPolicy', [
        request.safeAddress,
        request.safeAddress,
        SET_GUARD_SELECTOR,
        0,
      ]),
    })
  })

  it('should log and rethrow, when the read fails', async () => {
    const rpcError = new Error('rpc down')
    const provider = { call: jest.fn().mockRejectedValue(rpcError) } as unknown as JsonRpcProvider

    await expect(readSetterPolicy(provider, request)).rejects.toBe(rpcError)
    expect(logError).toHaveBeenCalledWith(ErrorCodes._665, rpcError, getRpcErrorContext(provider))
  })

  it('should rethrow without logging, when the RPC rate-limits the read', async () => {
    const rateLimit = Object.assign(new Error('Too Many Requests'), {
      code: 'SERVER_ERROR',
      response: { statusCode: 429 },
    })
    const provider = { call: jest.fn().mockRejectedValue(rateLimit) } as unknown as JsonRpcProvider

    await expect(readSetterPolicy(provider, request)).rejects.toBe(rateLimit)
    expect(logError).not.toHaveBeenCalled()
  })
})
