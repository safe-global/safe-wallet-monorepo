import type { JsonRpcProvider } from 'ethers'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { logError } from '@/services/exceptions'
import { chainBuilder } from '@/tests/builders/chains'
import { makeStoreWithChains } from '@/tests/storeWithChains'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { SET_GUARD_SELECTOR } from '../../public/services/guardExit'
import { setterPolicyApi } from '../setterPolicyApi'

const mockLoadError = new Error('chunk failed')

jest.mock('../../services/readSetterPolicy', () => {
  throw mockLoadError
})
jest.mock('@/hooks/wallets/getReadOnlyProvider', () => ({
  getReadOnlyProvider: jest.fn().mockResolvedValue({ call: jest.fn() } as unknown as JsonRpcProvider),
}))
jest.mock('@/services/exceptions', () => ({ logError: jest.fn() }))

describe('setterPolicyApi.getSetterPolicy', () => {
  it('should log the failure and return it as the error, when the reader cannot be loaded', async () => {
    const store = await makeStoreWithChains([chainBuilder().with({ chainId: '11155111' }).build()])
    const result = store.dispatch(
      setterPolicyApi.endpoints.getSetterPolicy.initiate({
        chainId: '11155111',
        guardAddress: fakerChecksummedAddress(),
        safeAddress: fakerChecksummedAddress(),
        setterSelector: SET_GUARD_SELECTOR,
        txHistoryTag: '1',
      }),
    )

    await expect(result.unwrap()).rejects.toBe(mockLoadError)
    expect(logError).toHaveBeenCalledWith(ErrorCodes._666, mockLoadError)
  })
})
