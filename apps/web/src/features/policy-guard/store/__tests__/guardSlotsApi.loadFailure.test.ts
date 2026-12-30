import type { JsonRpcProvider } from 'ethers'
import { apiSliceWithChainsConfig, chainsAdapter, chainsInitialState } from '@safe-global/store/gateway'
import { asError } from '@safe-global/utils/services/exceptions/utils'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { CONFIG_SERVICE_KEY } from '@/config/constants'
import { logError } from '@/services/exceptions'
import { makeStore } from '@/store'
import { chainBuilder } from '@/tests/builders/chains'
import { guardSlotsApi } from '../guardSlotsApi'

const mockLoadError = new Error('chunk failed')

vi.mock('../../services/readGuardSlots', () => {
  throw mockLoadError
})
vi.mock('@/hooks/wallets/getReadOnlyProvider', () => ({
  getReadOnlyProvider: vi.fn().mockResolvedValue({ getStorage: vi.fn() } as unknown as JsonRpcProvider),
}))
vi.mock('@/services/exceptions', () => ({ logError: vi.fn() }))

describe('guardSlotsApi.getGuardSlots when the reader cannot be loaded', () => {
  it('logs the load failure and returns it as the error', async () => {
    const store = makeStore()
    await store.dispatch(
      apiSliceWithChainsConfig.util.upsertQueryData(
        'getChainsConfigV2',
        CONFIG_SERVICE_KEY,
        chainsAdapter.setAll(chainsInitialState, [chainBuilder().with({ chainId: '11155111' }).build()]),
      ),
    )
    const result = store.dispatch(
      guardSlotsApi.endpoints.getGuardSlots.initiate({
        chainId: '11155111',
        safeAddress: '0x3333333333333333333333333333333333333333',
        txHistoryTag: '1',
      }),
    )
    const returnedError: unknown = await result.unwrap().catch((error: unknown) => error)

    expect(logError).toHaveBeenCalledWith(ErrorCodes._654, expect.objectContaining({ cause: mockLoadError }))
    expect(returnedError).toEqual(asError(vi.mocked(logError).mock.calls[0][1]))
  })
})
