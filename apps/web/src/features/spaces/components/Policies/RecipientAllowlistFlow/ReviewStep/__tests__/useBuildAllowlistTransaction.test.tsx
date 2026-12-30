import type * as AllowlistConfigurationsModule from '@/features/policy-guard/public/services/allowlistConfigurations'
import type * as PolicyEngineDeploymentsModule from '@/features/policy-guard/public/services/policyEngineDeployments'
import type { Mock } from 'vitest'
import type { ReactNode } from 'react'
import type { MetaTransactionData } from '@safe-global/types-kit'
import { act, fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import {
  EMPTY_ALLOWLIST_ERROR,
  GUARD_NOT_SUPPORTED_ERROR,
  GUARD_READ_ERROR,
  GUARD_UNAVAILABLE_ERROR,
  ALLOWLIST_UNAVAILABLE_ERROR,
  REMOVAL_TOO_LARGE_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { AllowlistRule } from '@/features/policy-guard/public/types'
import { usePolicyGuard, type UsePolicyGuardResult } from '@/features/policy-guard/public/hooks/usePolicyGuard'
import * as useChainsModule from '@/hooks/useChains'
import { createMultiSendCallOnlyTx } from '@/services/tx/tx-sender/create'
import { useHeldRequests } from '../../../hooks/useHeldRequests'
import { createAllowlistSetupTxs } from '@/features/policy-guard/public/services/createAllowlistSetupTxs'
import {
  createInvalidateRootTx,
  createRequestConfigurationTx,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { useBuildAllowlistTransaction } from '../useBuildAllowlistTransaction'

const mockServices = await vi.importActual<typeof AllowlistConfigurationsModule>(
  '@/features/policy-guard/public/services/allowlistConfigurations',
)

vi.mock('@safe-global/views/components/tx-flow/safe-scope/context', async () => ({
  ...(await vi.importActual('@safe-global/views/components/tx-flow/safe-scope/context')),
  useSafeScope: vi.fn(),
}))
vi.mock('@/features/policy-guard/public/hooks/usePolicyGuard', async () => ({
  ...(await vi.importActual('@/features/policy-guard/public/hooks/usePolicyGuard')),
  usePolicyGuard: vi.fn(),
}))
const mockBuildConfigurations = vi.fn()
vi.mock('@/features/policy-guard/public/services/allowlistConfigurations', async () => {
  const actual = await vi.importActual<typeof AllowlistConfigurationsModule>(
    '@/features/policy-guard/public/services/allowlistConfigurations',
  )
  return { ...actual, buildAllowlistConfigurations: (...args: unknown[]) => mockBuildConfigurations(...args) }
})
const mockConfiguredGuard = vi.fn()
vi.mock('@/features/policy-guard/public/services/policyEngineDeployments', async () => {
  const actual = await vi.importActual<typeof PolicyEngineDeploymentsModule>(
    '@/features/policy-guard/public/services/policyEngineDeployments',
  )
  return { ...actual, getPolicyGuardAddress: (chainId: string) => mockConfiguredGuard(chainId) }
})
vi.mock('@/services/tx/tx-sender/create', () => ({ createMultiSendCallOnlyTx: vi.fn() }))
vi.mock('../../../hooks/useHeldRequests', () => ({ useHeldRequests: vi.fn() }))

const actualPolicyEngineDeployments = await vi.importActual<typeof PolicyEngineDeploymentsModule>(
  '@/features/policy-guard/public/services/policyEngineDeployments',
)

const CHAIN_ID = '11155111'
const CHAIN_WITHOUT_GUARD = '999999'
const POLICY_GUARD_DELAY_5MIN_EXPIRY_7D = '0x670AD3afc0D4349070C5047B1Ac127BFa1Ee961B'
const POLICY_GUARD_DELAY_10MIN_EXPIRY_7D = '0x7768b510C8550E35DB85410842F9C85A8C88d97c'
const CONFIGURED_GUARD = (
  await vi.importActual<typeof PolicyEngineDeploymentsModule>(
    '@/features/policy-guard/public/services/policyEngineDeployments',
  )
).getPolicyGuardAddress(CHAIN_ID) as string
const OFFICIAL_TOKEN_CALLBACK_HANDLER = '0x54e86d004d71a8D2112ec75FaCE57D730b0433F3'
const SAFE = fakerChecksummedAddress()
const TOKEN = fakerChecksummedAddress()
const RECIPIENT = fakerChecksummedAddress()
const scope = { chainId: CHAIN_ID, safeAddress: SAFE, sdk: {} }
const erc20Rules: AllowlistRule[] = [{ tokenAddress: TOKEN, recipients: [RECIPIENT] }]
const nativeRules: AllowlistRule[] = [{ tokenAddress: ZERO_ADDRESS, recipients: [RECIPIENT] }]
const builtTx = { data: { to: SAFE } }

const setSafeTx = vi.fn()
const setSafeTxError = vi.fn()
const wrapper = ({ children }: { children: ReactNode }) => (
  <SafeTxContext.Provider value={{ setSafeTx, setSafeTxError } as unknown as SafeTxContextParams}>
    {children}
  </SafeTxContext.Provider>
)

const mockGuard = (result: Partial<UsePolicyGuardResult>) =>
  (usePolicyGuard as Mock).mockReturnValue({ isLoading: false, isRetrying: false, refetch: vi.fn(), ...result })

const mockFeature = (isReady = true) => vi.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(isReady)

const txSetCount = () => setSafeTx.mock.calls.filter(([tx]) => tx !== undefined).length
const sentBatch = () => (createMultiSendCallOnlyTx as Mock).mock.calls.at(-1)?.[0] as MetaTransactionData[]
const sentTargets = () => sentBatch().map(({ to }) => to)

describe('useBuildAllowlistTransaction', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockConfiguredGuard.mockImplementation((chainId: string) =>
      actualPolicyEngineDeployments.getPolicyGuardAddress(chainId),
    )
    mockBuildConfigurations.mockImplementation(mockServices.buildAllowlistConfigurations)
    ;(useSafeScope as Mock).mockReturnValue(scope)
    ;(createMultiSendCallOnlyTx as Mock).mockResolvedValue(builtTx)
    vi.mocked(useHeldRequests).mockReturnValue({ roots: [] })
    mockFeature()
  })

  it('should, when the guard still holds the root of an identical request, withdraw it before requesting it again', async () => {
    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
    const { result, rerender } = renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })
    await waitFor(() => expect(result.current.root).toBeDefined())
    const root = result.current.root as string

    vi.mocked(useHeldRequests).mockReturnValue({ roots: [root] })
    rerender()

    expect(useHeldRequests).toHaveBeenLastCalledWith(CHAIN_ID, SAFE, POLICY_GUARD_DELAY_5MIN_EXPIRY_7D)
    await waitFor(() => expect(result.current.txs).toHaveLength(2))
    expect(sentBatch()).toEqual([
      createInvalidateRootTx(POLICY_GUARD_DELAY_5MIN_EXPIRY_7D, root),
      createRequestConfigurationTx(POLICY_GUARD_DELAY_5MIN_EXPIRY_7D, root),
    ])
    expect(result.current.txs).toEqual(sentBatch())
  })

  it('should, when no guard is set up yet, not read the requests that a guard holds', async () => {
    mockGuard({ state: { status: 'none' } })
    renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(useHeldRequests).toHaveBeenLastCalledWith(CHAIN_ID, SAFE, undefined)
  })

  it('should, when the requests that the guard holds cannot be read, set the read error and no transaction', () => {
    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
    vi.mocked(useHeldRequests).mockReturnValue({ error: new Error('CGW down') })
    const { result } = renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

    expect(setSafeTxError).toHaveBeenCalledWith(expect.objectContaining({ message: GUARD_READ_ERROR }))
    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
    expect(result.current.configurations).toBeUndefined()
  })

  it('should, when the requests that the guard holds are loading, set neither a transaction nor an error', () => {
    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
    vi.mocked(useHeldRequests).mockReturnValue({})
    renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

    expect(setSafeTxError).not.toHaveBeenCalledWith(expect.anything())
    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
  })

  it('sets a multisend of 4 calls when no guard is set up', async () => {
    mockGuard({ state: { status: 'none' } })
    const { result } = renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(sentTargets()).toEqual([CONFIGURED_GUARD, SAFE, SAFE, SAFE])
    expect(createMultiSendCallOnlyTx).toHaveBeenCalledWith(expect.any(Array), scope)
    expect(result.current.guardState).toEqual({ status: 'none' })
    const { configurations: installed } = createAllowlistSetupTxs({
      chainId: CHAIN_ID,
      safeAddress: SAFE,
      guardAddress: CONFIGURED_GUARD,
      guardState: { status: 'none' },
      configurations: [
        ...mockServices.clearGuardExitConfigurations(SAFE),
        ...mockServices.buildAllowlistConfigurations(CHAIN_ID, erc20Rules),
      ],
    })
    expect(result.current.configurations).toEqual(installed)
    expect(result.current.root).toBe(getConfigurationRoot(installed))
    expect(result.current.txs).toEqual(sentBatch())
  })

  it('should, when the Safe already uses the TokenCallbackHandler, leave the fallback handler change out', async () => {
    ;(useSafeScope as Mock).mockReturnValue({
      ...scope,
      safe: { fallbackHandler: { value: OFFICIAL_TOKEN_CALLBACK_HANDLER } },
    })
    mockGuard({ state: { status: 'none' } })
    renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(sentTargets()).toEqual([CONFIGURED_GUARD, SAFE, SAFE])
  })

  it('should, when the guard is already known, return the exit clean-up and the allowlist configurations', async () => {
    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
    const { result } = renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

    await waitFor(() => expect(result.current.configurations).toBeDefined())
    expect(result.current.configurations).toEqual([
      ...mockServices.clearGuardExitConfigurations(SAFE),
      ...mockServices.buildAllowlistConfigurations(CHAIN_ID, erc20Rules),
    ])
  })

  it('sets a single call to the guard when it is already known', async () => {
    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
    renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(sentTargets()).toEqual([POLICY_GUARD_DELAY_5MIN_EXPIRY_7D])
  })

  it('rebuilds when the guard state changes from none to known', async () => {
    mockGuard({ state: { status: 'none' } })
    const { rerender } = renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })
    await waitFor(() => expect(txSetCount()).toBe(1))
    expect(sentTargets()).toEqual([CONFIGURED_GUARD, SAFE, SAFE, SAFE])

    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
    rerender()

    await waitFor(() => expect(txSetCount()).toBe(2))
    expect(sentTargets()).toEqual([POLICY_GUARD_DELAY_5MIN_EXPIRY_7D])
  })

  it('does not rebuild when the rules are re-created with the same values', async () => {
    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
    const { rerender } = renderHook(() => useBuildAllowlistTransaction(structuredClone(erc20Rules)), { wrapper })
    await waitFor(() => expect(txSetCount()).toBe(1))

    rerender()

    expect(createMultiSendCallOnlyTx).toHaveBeenCalledTimes(1)
  })

  it('keeps the transaction while the guard is re-read after a new Safe transaction', async () => {
    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
    const { result, rerender } = renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })
    await waitFor(() => expect(txSetCount()).toBe(1))
    setSafeTx.mockClear()

    mockGuard({ isLoading: true })
    rerender()
    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
    rerender()

    expect(setSafeTx).not.toHaveBeenCalled()
    expect(result.current.txs).toHaveLength(1)
  })

  it("should, when the Safe changes while its guard is read, drop the transaction and not build on the previous Safe's guard", async () => {
    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
    const { result, rerender } = renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })
    await waitFor(() => expect(txSetCount()).toBe(1))
    setSafeTx.mockClear()

    ;(useSafeScope as Mock).mockReturnValue({ ...scope, safeAddress: fakerChecksummedAddress() })
    mockGuard({ isLoading: true })
    rerender()

    expect(setSafeTx).toHaveBeenCalledWith(undefined)
    expect(createMultiSendCallOnlyTx).toHaveBeenCalledTimes(1)
    expect(result.current).toEqual({})
  })

  it('sets the error and no transaction when the guard read failed', () => {
    mockGuard({ error: new Error('rpc down') })
    const { result } = renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

    expect(setSafeTxError).toHaveBeenCalledWith(expect.objectContaining({ message: GUARD_READ_ERROR }))
    expect(setSafeTx).not.toHaveBeenCalledWith(expect.anything())
    expect(result.current.configurations).toBeUndefined()
  })

  it('sets the error and no transaction when the guard state is unknown', () => {
    mockGuard({ state: { status: 'unknown', foreignGuards: [{ slot: 'transaction', address: RECIPIENT }] } })
    const { result } = renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

    expect(setSafeTxError).toHaveBeenCalledWith(new Error(GUARD_NOT_SUPPORTED_ERROR))
    expect(setSafeTx).not.toHaveBeenCalledWith(expect.anything())
    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
    expect(result.current.configurations).toBeUndefined()
  })

  it('sets neither a transaction nor an error while the guard is loading', () => {
    mockGuard({ isLoading: true })
    renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

    expect(setSafeTx).not.toHaveBeenCalledWith(expect.anything())
    expect(setSafeTxError).not.toHaveBeenCalledWith(expect.anything())
  })

  it('sets neither a transaction nor an error while the feature is not ready', () => {
    mockFeature(false)
    mockGuard({ state: { status: 'none' } })
    renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

    expect(setSafeTx).not.toHaveBeenCalledWith(expect.anything())
    expect(setSafeTxError).not.toHaveBeenCalledWith(expect.anything())
  })

  it.each([
    ['the Safe SDK is not ready', { chainId: CHAIN_ID, safeAddress: SAFE }],
    ['no Safe is in scope', undefined],
  ])('should, when %s, build nothing and set no error', (_, safeScope) => {
    ;(useSafeScope as Mock).mockReturnValue(safeScope)
    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })

    renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
    expect(setSafeTxError).not.toHaveBeenCalledWith(expect.anything())
  })

  it('sets the error when the configurations cannot be built', () => {
    mockBuildConfigurations.mockImplementation(() => {
      throw new Error(ALLOWLIST_UNAVAILABLE_ERROR)
    })
    mockGuard({ state: { status: 'none' } })
    const { result } = renderHook(() => useBuildAllowlistTransaction(nativeRules), { wrapper })

    expect(setSafeTxError).toHaveBeenCalledWith(expect.objectContaining({ message: ALLOWLIST_UNAVAILABLE_ERROR }))
    expect(setSafeTx).not.toHaveBeenCalledWith(expect.anything())
    expect(result.current.configurations).toBeUndefined()
  })

  it('should, when the allowlist would be too large to remove later, set the error and no transaction', () => {
    const manyTokens: AllowlistRule[] = Array.from({ length: 49 }, (_, index) => ({
      tokenAddress: checksumAddress(`0x${(index + 1).toString(16).padStart(40, '0')}`),
      recipients: [RECIPIENT],
    }))
    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
    renderHook(() => useBuildAllowlistTransaction(manyTokens), { wrapper })

    expect(setSafeTxError).toHaveBeenCalledWith(new Error(REMOVAL_TOO_LARGE_ERROR))
    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
  })

  it('sets the error when creating the transaction fails', async () => {
    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
    ;(createMultiSendCallOnlyTx as Mock).mockRejectedValue(new Error('sdk failed'))
    const { result } = renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

    await waitFor(() => expect(setSafeTxError).toHaveBeenCalledWith(expect.objectContaining({ message: 'sdk failed' })))
    expect(setSafeTx).not.toHaveBeenCalledWith(expect.anything())
    expect(result.current.configurations).toBeUndefined()
  })

  it('clears the old transaction before setting the rebuilt one on none to known', async () => {
    mockGuard({ state: { status: 'none' } })
    const { rerender } = renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })
    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    setSafeTx.mockClear()

    const knownTx = { data: { to: 'known' } }
    ;(createMultiSendCallOnlyTx as Mock).mockResolvedValue(knownTx)
    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
    rerender()

    expect(setSafeTx).toHaveBeenNthCalledWith(1, undefined)
    await waitFor(() => expect(setSafeTx).toHaveBeenLastCalledWith(knownTx))
  })

  it('should, when an earlier build finishes after a newer one, keep the newer transaction and its calls', async () => {
    const earlierTx = { data: { to: SAFE, nonce: 1 } }
    const newerTx = { data: { to: SAFE, nonce: 2 } }
    let finishEarlier: (tx: typeof earlierTx) => void = () => {}
    let finishNewer: (tx: typeof newerTx) => void = () => {}
    ;(createMultiSendCallOnlyTx as Mock)
      .mockReturnValueOnce(new Promise((resolve) => (finishEarlier = resolve)))
      .mockReturnValueOnce(new Promise((resolve) => (finishNewer = resolve)))
    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
    const { result, rerender } = renderHook(({ rules }) => useBuildAllowlistTransaction(rules), {
      wrapper,
      initialProps: { rules: erc20Rules },
    })

    rerender({ rules: [{ tokenAddress: TOKEN, recipients: [RECIPIENT, fakerChecksummedAddress()] }] })
    await act(async () => finishNewer(newerTx))
    await act(async () => finishEarlier(earlierTx))

    expect(setSafeTx).toHaveBeenLastCalledWith(newerTx)
    expect(setSafeTx).not.toHaveBeenCalledWith(earlierTx)
    expect(result.current.txs).toEqual(sentBatch())
  })

  it('clears the transaction when the guard read then fails', async () => {
    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
    const { rerender } = renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })
    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    setSafeTx.mockClear()

    mockGuard({ error: new Error('rpc down') })
    rerender()

    expect(setSafeTx).toHaveBeenCalledWith(undefined)
    expect(setSafeTxError).toHaveBeenLastCalledWith(expect.objectContaining({ message: GUARD_READ_ERROR }))
  })

  it('clears an earlier error when the guard read recovers', async () => {
    mockGuard({ error: new Error('rpc down') })
    const { rerender } = renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })
    setSafeTxError.mockClear()

    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
    rerender()

    expect(setSafeTxError).toHaveBeenCalledWith(undefined)
    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(setSafeTxError).not.toHaveBeenCalledWith(expect.any(Error))
  })

  it('builds a single call to the installed guard, when the Safe is on a guard of another delay', async () => {
    mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D } })
    renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(setSafeTxError).not.toHaveBeenCalledWith(expect.any(Error))
    expect(sentBatch()).toEqual([expect.objectContaining({ to: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D })])
  })

  it('should, when the guard holds only the module slot, set the error and build nothing', () => {
    mockGuard({
      state: { status: 'partial', missingSlot: 'transaction', guardAddress: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D },
    })
    renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

    expect(setSafeTxError).toHaveBeenCalledWith(new Error(GUARD_NOT_SUPPORTED_ERROR))
    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
  })

  describe('when the configured delay has no deployment on the chain', () => {
    beforeEach(() => {
      mockConfiguredGuard.mockReturnValue(undefined)
    })

    it('sets the error when no guard is set up', () => {
      mockGuard({ state: { status: 'none' } })
      renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

      expect(setSafeTxError).toHaveBeenCalledWith(expect.objectContaining({ message: GUARD_UNAVAILABLE_ERROR }))
      expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
    })

    it('still builds for a Safe on an installed guard', async () => {
      mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D } })
      renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

      await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
      expect(setSafeTxError).not.toHaveBeenCalledWith(expect.any(Error))
    })
  })

  it('sets the error when the chain has no policy guard', () => {
    ;(useSafeScope as Mock).mockReturnValue({ ...scope, chainId: CHAIN_WITHOUT_GUARD })
    mockGuard({})
    renderHook(() => useBuildAllowlistTransaction(erc20Rules), { wrapper })

    expect(setSafeTxError).toHaveBeenCalledWith(expect.objectContaining({ message: GUARD_UNAVAILABLE_ERROR }))
    expect(setSafeTx).not.toHaveBeenCalledWith(builtTx)
  })

  describe('when editing a live allowlist', () => {
    const DAI = fakerChecksummedAddress()
    const ADDED = fakerChecksummedAddress()
    const KEPT = fakerChecksummedAddress()
    const baseline: AllowlistRule[] = [{ tokenAddress: TOKEN, recipients: [RECIPIENT] }]
    const desired: AllowlistRule[] = [{ tokenAddress: TOKEN, recipients: [RECIPIENT, ADDED] }]
    const changeSet = () => mockServices.buildAllowlistChangeConfigurations(CHAIN_ID, baseline, desired)

    it('sets a single request to the installed guard holding only the change set', async () => {
      mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
      const { result } = renderHook(
        () => useBuildAllowlistTransaction(desired, baseline, POLICY_GUARD_DELAY_5MIN_EXPIRY_7D),
        { wrapper },
      )

      await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
      expect(result.current.configurations).toEqual(changeSet())
      expect(result.current.root).toBe(getConfigurationRoot(changeSet()))
      expect(sentBatch()).toEqual([expect.objectContaining({ to: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D })])
      const exitTargets = mockServices
        .clearGuardExitConfigurations(SAFE)
        .map(({ target }: { target: string }) => target)
      expect(result.current.configurations?.some(({ target }) => exitTargets.includes(target))).toBe(false)
    })

    it.each<[UsePolicyGuardResult['state']]>([
      [{ status: 'partial', missingSlot: 'module', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D }],
      [{ status: 'none' }],
    ])('sets the not-supported error and no transaction for %j', (state) => {
      mockGuard({ state })
      renderHook(() => useBuildAllowlistTransaction(desired, baseline, POLICY_GUARD_DELAY_5MIN_EXPIRY_7D), { wrapper })

      expect(setSafeTxError).toHaveBeenCalledWith(new Error(GUARD_NOT_SUPPORTED_ERROR))
      expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
    })

    it('builds on a Safe on a guard of another delay, and sends it to that guard', async () => {
      mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D } })
      renderHook(
        () => useBuildAllowlistTransaction(desired, baseline, POLICY_GUARD_DELAY_10MIN_EXPIRY_7D.toLowerCase()),
        { wrapper },
      )

      await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
      expect(setSafeTxError).not.toHaveBeenCalledWith(expect.any(Error))
      expect(sentBatch()).toEqual([expect.objectContaining({ to: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D })])
    })

    it('sets the not-supported error when the installed guard is not the one holding the allowlist', () => {
      mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D } })
      renderHook(() => useBuildAllowlistTransaction(desired, baseline, POLICY_GUARD_DELAY_5MIN_EXPIRY_7D), { wrapper })

      expect(setSafeTxError).toHaveBeenCalledWith(new Error(GUARD_NOT_SUPPORTED_ERROR))
      expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
    })

    it('sets the empty error when nothing changes', () => {
      mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
      renderHook(() => useBuildAllowlistTransaction(baseline, baseline, POLICY_GUARD_DELAY_5MIN_EXPIRY_7D), { wrapper })

      expect(setSafeTxError).toHaveBeenCalledWith(new Error(EMPTY_ALLOWLIST_ERROR))
      expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
    })

    it('should, when the live tokens have different recipients, change only the pairs the form changes', async () => {
      const uneven: AllowlistRule[] = [
        { tokenAddress: TOKEN, recipients: [RECIPIENT, KEPT] },
        { tokenAddress: DAI, recipients: [RECIPIENT] },
      ]
      const edited: AllowlistRule[] = [uneven[0], { tokenAddress: DAI, recipients: [RECIPIENT, ADDED] }]
      mockGuard({ state: { status: 'known', guardAddress: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D } })
      const { result } = renderHook(
        () => useBuildAllowlistTransaction(edited, uneven, POLICY_GUARD_DELAY_5MIN_EXPIRY_7D),
        { wrapper },
      )

      await waitFor(() => expect(result.current.configurations).toBeDefined())
      expect(result.current.configurations).toHaveLength(1)
      expect(
        result.current.configurations!.map(({ target, data }) => [
          target.toLowerCase(),
          mockServices.decodeErc20TransferPolicyData(data).recipients,
        ]),
      ).toEqual([[DAI.toLowerCase(), [{ account: ADDED, permission: 'ALWAYS' }]]])
    })
  })
})
