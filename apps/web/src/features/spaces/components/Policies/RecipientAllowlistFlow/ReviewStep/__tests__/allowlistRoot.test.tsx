import type { ReactNode } from 'react'
import { getAddress, Interface } from 'ethers'
import { faker } from '@faker-js/faker'
import { act, fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope'
import type { AllowlistRule } from '@/features/policy-guard/public/types'
import { usePolicyGuard } from '@/features/policy-guard/public/hooks/usePolicyGuard'
import {
  buildAllowlistConfigurations,
  clearGuardExitConfigurations,
} from '@/features/policy-guard/public/services/allowlistConfigurations'
import { getConfigurationRoot } from '@/features/policy-guard/public/services/policyGuardEncoders'
import * as useChainsModule from '@/hooks/useChains'
import { useCurrentSpaceId } from '../../../../../public/hooks/useCurrentSpaceId'
import { createMultiSendCallOnlyTx } from '@/services/tx/tx-sender/create'
import { usePoliciesCreateConfigurationRequestV1Mutation } from '@/store/api/gateway/spacePolicies'
import { useSaveAllowlistConfiguration } from '../../hooks/useSaveAllowlistConfiguration'
import { useBuildAllowlistTransaction } from '../useBuildAllowlistTransaction'

jest.mock('@safe-global/views/components/tx-flow/safe-scope', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/safe-scope'),
  useSafeScope: jest.fn(),
}))
jest.mock('@/features/policy-guard/public/hooks/usePolicyGuard', () => ({
  ...jest.requireActual('@/features/policy-guard/public/hooks/usePolicyGuard'),
  usePolicyGuard: jest.fn(),
}))
jest.mock('@/services/tx/tx-sender/create', () => ({ createMultiSendCallOnlyTx: jest.fn() }))
const mockNoPendingChanges = { currentData: [] }
jest.mock('@/store/api/gateway/spacePolicies', () => ({
  usePoliciesCreateConfigurationRequestV1Mutation: jest.fn(),
  useSpacePoliciesGetPendingPoliciesV1Query: () => mockNoPendingChanges,
}))
jest.mock('../../../../../public/hooks/useCurrentSpaceId', () => ({ useCurrentSpaceId: jest.fn() }))

const CHAIN_ID = '11155111'
const SAFE = fakerChecksummedAddress()
const TOKEN = fakerChecksummedAddress()
const RECIPIENT = fakerChecksummedAddress()
const rules: AllowlistRule[] = [{ tokenAddress: TOKEN, recipients: [RECIPIENT] }]

const wrapper = ({ children }: { children: ReactNode }) => (
  <SafeTxContext.Provider value={{ setSafeTx: jest.fn(), setSafeTxError: jest.fn() } as unknown as SafeTxContextParams}>
    {children}
  </SafeTxContext.Provider>
)

const GUARD_180 = '0x4d1fB05cc9bcd31cCA651B2833b4E71229c31d1f'

const setUp = (status: 'none' | 'known') => {
  const mutate = jest.fn().mockReturnValue({ unwrap: jest.fn().mockResolvedValue({}) })
  ;(useSafeScope as jest.Mock).mockReturnValue({ chainId: CHAIN_ID, safeAddress: SAFE, sdk: {} })
  ;(usePolicyGuard as jest.Mock).mockReturnValue({
    state: status === 'known' ? { status, guardAddress: GUARD_180 } : { status },
  })
  ;(createMultiSendCallOnlyTx as jest.Mock).mockResolvedValue({ data: { to: SAFE } })
  ;(usePoliciesCreateConfigurationRequestV1Mutation as jest.Mock).mockReturnValue([mutate, { isLoading: false }])
  ;(useCurrentSpaceId as jest.Mock).mockReturnValue('42')
  jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(true)
  return mutate
}

const buildAndSave = async () => {
  const build = renderHook(() => useBuildAllowlistTransaction(rules), { wrapper })
  await waitFor(() => {
    if (!build.result.current.configurations) throw new Error('The setup is not built yet')
  })
  const { configurations, root } = build.result.current
  const save = renderHook(() => useSaveAllowlistConfiguration(), { wrapper })
  await act(async () => {
    await save.result.current.save(configurations!, {
      safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
      isExecuted: false,
    })
  })
  const [[txs]] = (createMultiSendCallOnlyTx as jest.Mock).mock.calls
  return { txs, root: root! }
}

describe('allowlist configuration root', () => {
  beforeEach(() => jest.clearAllMocks())

  it('saves exactly what a first setup configures immediately, defaults included', async () => {
    const mutate = setUp('none')
    const { txs, root } = await buildAndSave()

    const configured = new Interface([
      'function configureImmediately(tuple(address target, bytes4 selector, uint8 operation, address policy, bytes data)[] configurations)',
    ]).parseTransaction({ data: txs[0].data })?.args[0]
    const { configurations: saved } = mutate.mock.calls[0][0].createPolicyConfigurationRequestDto

    expect(saved.length).toBeGreaterThan(rules.length)
    const checksummed = saved.map((entry: { target: string; policy: string }) => ({
      ...entry,
      target: getAddress(entry.target),
      policy: getAddress(entry.policy),
    }))
    expect(checksummed).toEqual(
      configured.map(([target, selector, operation, policy, data]: [string, string, bigint, string, string]) => ({
        target,
        selector,
        operation: Number(operation),
        policy,
        data,
      })),
    )
    expect(root).toBe(getConfigurationRoot(saved))
  })

  it('requests the root of exactly the saved configurations', async () => {
    const mutate = setUp('known')
    const { txs } = await buildAndSave()

    const decoded = new Interface(['function requestConfiguration(bytes32 configureRoot)']).parseTransaction({
      data: txs[0].data,
    })
    const { configurations: saved } = mutate.mock.calls[0][0].createPolicyConfigurationRequestDto

    expect(decoded?.args[0]).toBe(getConfigurationRoot(saved))
    expect(saved).toEqual([...clearGuardExitConfigurations(SAFE), ...buildAllowlistConfigurations(CHAIN_ID, rules)])
  })
})
