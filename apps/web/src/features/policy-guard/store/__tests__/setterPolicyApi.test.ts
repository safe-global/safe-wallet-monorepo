import { AbiCoder, Interface, type JsonRpcProvider } from 'ethers'
import { getReadOnlyProvider } from '@/hooks/wallets/getReadOnlyProvider'
import { chainBuilder } from '@/tests/builders/chains'
import { makeStoreWithChains } from '@/tests/storeWithChains'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { SET_GUARD_SELECTOR } from '../../public/services/guardExit'
import { setterPolicyApi, type SetterPolicyArgs } from '../setterPolicyApi'

jest.mock('@/hooks/wallets/getReadOnlyProvider', () => ({ getReadOnlyProvider: jest.fn() }))

const SEPOLIA = '11155111'
const sepolia = chainBuilder().with({ chainId: SEPOLIA }).build()
const GET_POLICY = new Interface(['function getPolicy(address,address,bytes,uint8)'])
const args: SetterPolicyArgs = {
  chainId: SEPOLIA,
  guardAddress: fakerChecksummedAddress(),
  safeAddress: fakerChecksummedAddress(),
  setterSelector: SET_GUARD_SELECTOR,
  txHistoryTag: '1',
  customRpc: 'https://custom.rpc',
}

const mockAnswer = (policy: string) => {
  const call = jest.fn().mockResolvedValue(AbiCoder.defaultAbiCoder().encode(['uint256', 'address'], [0, policy]))
  jest.mocked(getReadOnlyProvider).mockResolvedValue({ call } as unknown as JsonRpcProvider)
  return call
}

describe('setterPolicyApi.getSetterPolicy', () => {
  it('should ask the guard through the custom RPC and return the policy that it answers', async () => {
    const store = await makeStoreWithChains([sepolia])
    const policy = fakerChecksummedAddress()
    const call = mockAnswer(policy)

    const result = store.dispatch(setterPolicyApi.endpoints.getSetterPolicy.initiate(args))

    await expect(result.unwrap()).resolves.toBe(policy)
    expect(getReadOnlyProvider).toHaveBeenCalledWith(sepolia, 'https://custom.rpc')
    expect(call).toHaveBeenCalledWith({
      to: args.guardAddress,
      data: GET_POLICY.encodeFunctionData('getPolicy', [args.safeAddress, args.safeAddress, SET_GUARD_SELECTOR, 0]),
    })
  })

  it('should read again, when the Safe has a new transaction', async () => {
    const store = await makeStoreWithChains([sepolia])
    const call = mockAnswer(fakerChecksummedAddress())

    await store.dispatch(setterPolicyApi.endpoints.getSetterPolicy.initiate(args)).unwrap()
    await store.dispatch(setterPolicyApi.endpoints.getSetterPolicy.initiate({ ...args, txHistoryTag: '2' })).unwrap()

    expect(call).toHaveBeenCalledTimes(2)
  })
})
