import { faker } from '@faker-js/faker'
import { toBeHex } from 'ethers'
import { EthSafeTransaction } from '@safe-global/protocol-kit'
import type { SafeState } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import { GUARD_STORAGE_POSITION } from '@safe-global/utils/components/tx/security/tenderly/utils'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { getReadOnlyCurrentGnosisSafeContract } from '@/src/services/contracts/safeContracts'
import { getSimulationPayload } from '../utils'

jest.mock('@/src/services/contracts/safeContracts', () => ({
  getReadOnlyCurrentGnosisSafeContract: jest.fn(),
  getReadOnlyMultiSendCallOnlyContract: jest.fn(),
}))

const SEPOLIA_CHAIN_ID = '11155111'
const POLICY_GUARD = '0xf72B9e66c1d76B30D1bAc9d06254125467DAD488'
const OTHER_GUARD = faker.finance.ethereumAddress()
const SAFE_ADDRESS = faker.finance.ethereumAddress()

const simulateWithGuard = (guard: string) => {
  const executionOwner = faker.finance.ethereumAddress()
  const transactions = new EthSafeTransaction({
    to: faker.finance.ethereumAddress(),
    value: '0',
    data: '0x',
    baseGas: '0',
    gasPrice: '0',
    gasToken: ZERO_ADDRESS,
    nonce: 0,
    operation: 0,
    refundReceiver: ZERO_ADDRESS,
    safeTxGas: '0',
  })
  const safe = {
    threshold: 1,
    nonce: 0,
    chainId: SEPOLIA_CHAIN_ID,
    address: { value: SAFE_ADDRESS },
    guard: { value: guard },
  } as SafeState

  return getSimulationPayload({ executionOwner, gasLimit: 50_000, safe, transactions })
}

describe('getSimulationPayload', () => {
  beforeEach(() => {
    jest.mocked(getReadOnlyCurrentGnosisSafeContract).mockResolvedValue({
      encode: () => '0x',
      getAddress: () => SAFE_ADDRESS,
    } as unknown as Awaited<ReturnType<typeof getReadOnlyCurrentGnosisSafeContract>>)
  })

  it('simulates with the policy guard on the Safe', async () => {
    const payload = await simulateWithGuard(POLICY_GUARD)

    expect(payload.state_objects).toBeUndefined()
  })

  it('simulates without any other guard', async () => {
    const payload = await simulateWithGuard(OTHER_GUARD)

    expect(payload.state_objects?.[SAFE_ADDRESS].storage).toEqual({
      [GUARD_STORAGE_POSITION]: toBeHex(ZERO_ADDRESS, 32),
    })
  })
})
