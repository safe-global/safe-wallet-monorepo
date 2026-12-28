import type { JsonRpcProvider } from 'ethers'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { logError } from '@/services/exceptions'
import { chainBuilder } from '@/tests/builders/chains'
import { makeStoreWithChains } from '@/tests/storeWithChains'
import { guardSlotsApi } from '../guardSlotsApi'

const mockLoadError = new Error('chunk failed')

jest.mock('../../services/readGuardSlots', () => {
  throw mockLoadError
})
jest.mock('@/hooks/wallets/getReadOnlyProvider', () => ({
  getReadOnlyProvider: jest.fn().mockResolvedValue({ getStorage: jest.fn() } as unknown as JsonRpcProvider),
}))
jest.mock('@/services/exceptions', () => ({ logError: jest.fn() }))

describe('guardSlotsApi.getGuardSlots when the reader cannot be loaded', () => {
  it('logs the load failure and returns it as the error', async () => {
    const store = await makeStoreWithChains([chainBuilder().with({ chainId: '11155111' }).build()])
    const result = store.dispatch(
      guardSlotsApi.endpoints.getGuardSlots.initiate({
        chainId: '11155111',
        safeAddress: '0x3333333333333333333333333333333333333333',
        txHistoryTag: '1',
      }),
    )
    await expect(result.unwrap()).rejects.toBe(mockLoadError)
    expect(logError).toHaveBeenCalledWith(ErrorCodes._654, mockLoadError)
  })
})
