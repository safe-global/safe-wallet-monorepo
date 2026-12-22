import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'
import { NATIVE_TRANSFER_SELECTOR } from '@safe-global/utils/features/policy-guard/constants'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import {
  getPolicyEngineAddress,
  getPolicyGuardAddress,
} from '@/features/policy-guard/public/services/policyEngineDeployments'
import {
  createApplyConfigurationTx,
  createInvalidateRootTx,
  createRequestConfigurationTx,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { transactionDataBuilder } from '@/tests/builders/transactionDetails'
import { mockHasFeature } from '@/tests/mocks/hooks'
import { fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import { usePolicyConfigurations } from '../hooks/usePolicyConfigurations'

const mockStored: { configurations?: PolicyConfiguration[]; isLoading: boolean } = { isLoading: false }
const mockLookup = jest.fn()

jest.mock('@/hooks/useChains')
jest.mock('../../../Policies/hooks/useStoredConfigurationRequest', () => ({
  useStoredConfigurationRequest: (...args: unknown[]) => {
    mockLookup(...args)
    return mockStored
  },
}))
jest.mock('../../../Policies/RecipientAllowlistFlow/hooks/useAllowlistAddressInfo', () => ({
  useAllowlistAddressInfo: () => () => ({}),
}))

const CHAIN_ID = '11155111'
const SAFE = fakerChecksummedAddress()
const ALICE = fakerChecksummedAddress()
const GUARD = getPolicyGuardAddress(CHAIN_ID) ?? ''
const CONFIGURATION: PolicyConfiguration = {
  target: ALICE,
  selector: NATIVE_TRANSFER_SELECTOR,
  operation: OperationType.Call,
  policy: getPolicyEngineAddress(CHAIN_ID, 'NativeTransferPolicy') ?? '',
  data: '0x',
}
const ROOT = getConfigurationRoot([CONFIGURATION])

const READY = {
  state: 'ready',
  transfers: [
    expect.objectContaining({
      recipients: [{ address: ALICE, change: 'added', name: undefined }],
      contractData: [
        { id: expect.any(String), label: 'target', value: { kind: 'mono', text: ALICE } },
        { id: expect.any(String), label: 'selector', value: { kind: 'mono', text: NATIVE_TRANSFER_SELECTOR } },
        { id: expect.any(String), label: 'operation', value: { kind: 'mono', text: '0' } },
        { id: expect.any(String), label: 'policy', value: { kind: 'mono', text: CONFIGURATION.policy } },
        { id: expect.any(String), label: 'data', value: { kind: 'mono', text: '0x' } },
      ],
    }),
  ],
  signerActions: [],
  otherConfigurations: [],
  removedConfigurations: [],
}

const configurationsOf = (call: MetaTransactionData, isAllowlistEnabled = true) => {
  mockHasFeature(isAllowlistEnabled)
  const txData = transactionDataBuilder()
    .with({ to: { value: call.to }, hexData: call.data, operation: 0, value: '0' })
    .build()
  const { result } = renderHook(() => usePolicyConfigurations(CHAIN_ID, SAFE, txData))
  return result.current(call)
}

describe('usePolicyConfigurations', () => {
  beforeEach(() => {
    mockStored.configurations = undefined
    mockStored.isLoading = false
    mockLookup.mockClear()
  })

  it('decodes the configurations a configuring call carries, with each field of a configuration as a row of its contract data', () => {
    expect(configurationsOf(createApplyConfigurationTx(GUARD, [CONFIGURATION]))).toEqual(READY)
  })

  it("reads a request's configurations from CGW by its root", () => {
    mockStored.configurations = [CONFIGURATION]

    expect(configurationsOf(createRequestConfigurationTx(GUARD, ROOT))).toEqual(READY)
    expect(mockLookup).toHaveBeenCalledWith({ chainId: CHAIN_ID, safeAddress: SAFE }, ROOT)
  })

  it('loads the configurations of a request until CGW answers', () => {
    mockStored.isLoading = true

    expect(configurationsOf(createRequestConfigurationTx(GUARD, ROOT))).toEqual({ state: 'loading' })
  })

  it('marks the configurations of a request unavailable when CGW has none', () => {
    expect(configurationsOf(createRequestConfigurationTx(GUARD, ROOT))).toEqual({ state: 'unavailable' })
  })

  it('marks the configurations of a request unavailable when CGW has ones of another root', () => {
    mockStored.configurations = [{ ...CONFIGURATION, data: '0x01' }]

    expect(configurationsOf(createRequestConfigurationTx(GUARD, ROOT))).toEqual({ state: 'unavailable' })
  })

  it('gives no configurations to a call that sets none', () => {
    expect(configurationsOf(createInvalidateRootTx(GUARD, ROOT))).toBeUndefined()
    expect(mockLookup).toHaveBeenLastCalledWith({ chainId: CHAIN_ID, safeAddress: SAFE }, undefined)
  })

  it('gives no configurations to a call to an unknown contract', () => {
    expect(configurationsOf(createApplyConfigurationTx(fakerChecksummedAddress(), [CONFIGURATION]))).toBeUndefined()
  })

  it('gives no configurations while the chain has the allowlist off', () => {
    expect(configurationsOf(createApplyConfigurationTx(GUARD, [CONFIGURATION]), false)).toBeUndefined()
  })
})
