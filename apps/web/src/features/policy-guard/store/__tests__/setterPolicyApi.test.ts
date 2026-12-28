import { AbiCoder, type JsonRpcProvider } from 'ethers'
import { apiSliceWithChainsConfig, chainsAdapter, chainsInitialState } from '@safe-global/store/gateway'
import { CONFIG_SERVICE_KEY } from '@/config/constants'
import { getReadOnlyProvider } from '@/hooks/wallets/getReadOnlyProvider'
import { makeStore } from '@/store'
import { chainBuilder } from '@/tests/builders/chains'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { SET_GUARD_SELECTOR } from '../../public/services/guardExit'
import { setterPolicyApi, type SetterPolicyArgs } from '../setterPolicyApi'

jest.mock('@/hooks/wallets/getReadOnlyProvider', () => ({ getReadOnlyProvider: jest.fn() }))

const SEPOLIA = '11155111'
const args: SetterPolicyArgs = {
  chainId: SEPOLIA,
  guardAddress: fakerChecksummedAddress(),
  safeAddress: fakerChecksummedAddress(),
  setterSelector: SET_GUARD_SELECTOR,
  txHistoryTag: '1',
}

const setupStore = async () => {
  const store = makeStore()
  await store.dispatch(
    apiSliceWithChainsConfig.util.upsertQueryData(
      'getChainsConfigV2',
      CONFIG_SERVICE_KEY,
      chainsAdapter.setAll(chainsInitialState, [chainBuilder().with({ chainId: SEPOLIA }).build()]),
    ),
  )
  return store
}

const mockAnswer = (policy: string) => {
  const call = jest.fn().mockResolvedValue(AbiCoder.defaultAbiCoder().encode(['uint256', 'address'], [0, policy]))
  jest.mocked(getReadOnlyProvider).mockResolvedValue({ call } as unknown as JsonRpcProvider)
  return call
}

describe('setterPolicyApi.getSetterPolicy', () => {
  it('should return the policy that the guard answers', async () => {
    const store = await setupStore()
    const policy = fakerChecksummedAddress()
    mockAnswer(policy)

    const result = store.dispatch(setterPolicyApi.endpoints.getSetterPolicy.initiate(args))

    await expect(result.unwrap()).resolves.toBe(policy)
  })

  it('should read again, when the Safe has a new transaction', async () => {
    const store = await setupStore()
    const call = mockAnswer(fakerChecksummedAddress())

    await store.dispatch(setterPolicyApi.endpoints.getSetterPolicy.initiate(args)).unwrap()
    await store.dispatch(setterPolicyApi.endpoints.getSetterPolicy.initiate({ ...args, txHistoryTag: '2' })).unwrap()

    expect(call).toHaveBeenCalledTimes(2)
  })
})
