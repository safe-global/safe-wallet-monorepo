import type { Mock } from 'vitest'
import type { ReactNode } from 'react'
import { getAddress, Interface } from 'ethers'
import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { act, fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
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
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { useSaveAllowlistConfiguration } from '../../../hooks/useSaveAllowlistConfiguration'
import { useBuildAllowlistTransaction } from '../useBuildAllowlistTransaction'

vi.mock('@safe-global/views/components/tx-flow/safe-scope/context', async () => ({
  ...(await vi.importActual('@safe-global/views/components/tx-flow/safe-scope/context')),
  useSafeScope: vi.fn(),
}))
vi.mock('@/features/policy-guard/public/hooks/usePolicyGuard', async () => ({
  ...(await vi.importActual('@/features/policy-guard/public/hooks/usePolicyGuard')),
  usePolicyGuard: vi.fn(),
}))
vi.mock('@/services/tx/tx-sender/create', () => ({ createMultiSendCallOnlyTx: vi.fn() }))
const mockNoPendingChanges = { currentData: [] }
vi.mock('@/store/api/gateway/spacePolicies', async () => ({
  ...(await vi.importActual('@/store/api/gateway/spacePolicies')),
  useSpacePoliciesGetPendingPoliciesV1Query: () => mockNoPendingChanges,
}))
vi.mock('../../../../../public/hooks/useCurrentSpaceId', () => ({ useCurrentSpaceId: vi.fn() }))

const CHAIN_ID = '11155111'
const SAFE = fakerChecksummedAddress()
const TOKEN = fakerChecksummedAddress()
const RECIPIENT = fakerChecksummedAddress()
const rules: AllowlistRule[] = [{ tokenAddress: TOKEN, recipients: [RECIPIENT] }]

const wrapper = ({ children }: { children: ReactNode }) => (
  <SafeTxContext.Provider value={{ setSafeTx: vi.fn(), setSafeTxError: vi.fn() } as unknown as SafeTxContextParams}>
    {children}
  </SafeTxContext.Provider>
)

const POLICY_GUARD_DELAY_5MIN_EXPIRY_7D = '0x670AD3afc0D4349070C5047B1Ac127BFa1Ee961B'

const setUp = (status: 'none' | 'known') => {
  const saved: PolicyConfiguration[][] = []
  server.use(
    http.post(
      `${GATEWAY_URL}/v1/spaces/:spaceId/chains/:chainId/safes/:safeAddress/policies/requests`,
      async ({ request }) => {
        saved.push(((await request.json()) as { configurations: PolicyConfiguration[] }).configurations)
        return HttpResponse.json({ root: faker.string.hexadecimal({ length: 64 }) }, { status: 201 })
      },
    ),
  )
  ;(useSafeScope as Mock).mockReturnValue({ chainId: CHAIN_ID, safeAddress: SAFE, sdk: {} })
  ;(usePolicyGuard as Mock).mockReturnValue({
    state: status === 'known' ? { status, guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } : { status },
  })
  ;(createMultiSendCallOnlyTx as Mock).mockResolvedValue({ data: { to: SAFE } })
  ;(useCurrentSpaceId as Mock).mockReturnValue('42')
  vi.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(true)
  return saved
}

const buildAndSave = async () => {
  const build = renderHook(() => useBuildAllowlistTransaction(rules), { wrapper })
  await waitFor(() => {
    if (!build.result.current.configurations) {
      throw new Error('The setup is not built yet')
    }
  })
  const { configurations, root } = build.result.current
  const save = renderHook(() => useSaveAllowlistConfiguration(), { wrapper })
  await act(async () => {
    await save.result.current.save(configurations!, faker.string.hexadecimal({ length: 64, casing: 'lower' }))
  })
  const [[txs]] = (createMultiSendCallOnlyTx as Mock).mock.calls
  return { txs, root: root! }
}

describe('allowlist configuration root', () => {
  beforeEach(() => vi.clearAllMocks())

  it('saves exactly what a first setup configures immediately, defaults included', async () => {
    const posted = setUp('none')
    const { txs, root } = await buildAndSave()

    const configured = new Interface([
      'function configureImmediately(tuple(address target, bytes4 selector, uint8 operation, address policy, bytes data)[] configurations)',
    ]).parseTransaction({ data: txs[0].data })?.args[0]
    const [saved] = posted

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
    const posted = setUp('known')
    const { txs } = await buildAndSave()

    const decoded = new Interface(['function requestConfiguration(bytes32 configureRoot)']).parseTransaction({
      data: txs[0].data,
    })
    const [saved] = posted

    expect(decoded?.args[0]).toBe(getConfigurationRoot(saved))
    expect(saved).toEqual([...clearGuardExitConfigurations(SAFE), ...buildAllowlistConfigurations(CHAIN_ID, rules)])
  })
})
