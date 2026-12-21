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
import { usePolicyRules } from '../hooks/usePolicyRules'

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
const RULE: PolicyConfiguration = {
  target: ALICE,
  selector: NATIVE_TRANSFER_SELECTOR,
  operation: OperationType.Call,
  policy: getPolicyEngineAddress(CHAIN_ID, 'NativeTransferPolicy') ?? '',
  data: '0x',
}
const ROOT = getConfigurationRoot([RULE])

const READY = {
  state: 'ready',
  transfers: [
    expect.objectContaining({
      recipients: [{ address: ALICE, change: 'added', name: undefined }],
      contractData: [
        { id: expect.any(String), label: 'target', value: { kind: 'mono', text: ALICE } },
        { id: expect.any(String), label: 'selector', value: { kind: 'mono', text: NATIVE_TRANSFER_SELECTOR } },
        { id: expect.any(String), label: 'operation', value: { kind: 'mono', text: '0' } },
        { id: expect.any(String), label: 'policy', value: { kind: 'mono', text: RULE.policy } },
        { id: expect.any(String), label: 'data', value: { kind: 'mono', text: '0x' } },
      ],
    }),
  ],
  signerActions: [],
  everythingElse: [],
  otherRules: [],
  housekeeping: [],
}

const rulesOf = (call: MetaTransactionData, isAllowlistEnabled = true) => {
  mockHasFeature(isAllowlistEnabled)
  const txData = transactionDataBuilder()
    .with({ to: { value: call.to }, hexData: call.data, operation: 0, value: '0' })
    .build()
  const { result } = renderHook(() => usePolicyRules(CHAIN_ID, SAFE, txData))
  return result.current(call)
}

describe('usePolicyRules', () => {
  beforeEach(() => {
    mockStored.configurations = undefined
    mockStored.isLoading = false
    mockLookup.mockClear()
  })

  it('decodes the rules a configuring call carries, with each field of a rule as a row of its contract data', () => {
    expect(rulesOf(createApplyConfigurationTx(GUARD, [RULE]))).toEqual(READY)
  })

  it("reads a request's rules from CGW by its root", () => {
    mockStored.configurations = [RULE]

    expect(rulesOf(createRequestConfigurationTx(GUARD, ROOT))).toEqual(READY)
    expect(mockLookup).toHaveBeenCalledWith({ chainId: CHAIN_ID, safeAddress: SAFE }, ROOT)
  })

  it('loads the rules of a request until CGW answers', () => {
    mockStored.isLoading = true

    expect(rulesOf(createRequestConfigurationTx(GUARD, ROOT))).toEqual({ state: 'loading' })
  })

  it('marks the rules of a request unavailable when CGW has none or ones of another root', () => {
    expect(rulesOf(createRequestConfigurationTx(GUARD, ROOT))).toEqual({ state: 'unavailable' })

    mockStored.configurations = [{ ...RULE, data: '0x01' }]
    expect(rulesOf(createRequestConfigurationTx(GUARD, ROOT))).toEqual({ state: 'unavailable' })
  })

  it('gives no rules to a call that sets none, to an unknown contract, or while the chain has the allowlist off', () => {
    expect(rulesOf(createInvalidateRootTx(GUARD, ROOT))).toBeUndefined()
    expect(rulesOf(createApplyConfigurationTx(fakerChecksummedAddress(), [RULE]))).toBeUndefined()
    expect(rulesOf(createApplyConfigurationTx(GUARD, [RULE]), false)).toBeUndefined()
    expect(mockLookup).toHaveBeenLastCalledWith({ chainId: CHAIN_ID, safeAddress: SAFE }, undefined)
  })
})
