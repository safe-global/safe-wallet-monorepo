import type { JsonRpcProvider } from 'ethers'
import { apiSliceWithChainsConfig, chainsAdapter, chainsInitialState } from '@safe-global/store/gateway'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { CONFIG_SERVICE_KEY } from '@/config/constants'
import { logError } from '@/services/exceptions'
import { makeStore } from '@/store'
import { chainBuilder } from '@/tests/builders/chains'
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
    const store = makeStore()
    await store.dispatch(
      apiSliceWithChainsConfig.util.upsertQueryData(
        'getChainsConfigV2',
        CONFIG_SERVICE_KEY,
        chainsAdapter.setAll(chainsInitialState, [chainBuilder().with({ chainId: '11155111' }).build()]),
      ),
    )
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
