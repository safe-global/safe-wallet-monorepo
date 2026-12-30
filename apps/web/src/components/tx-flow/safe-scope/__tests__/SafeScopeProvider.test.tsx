import type { Mock, MockInstance } from 'vitest'
import { act, renderHook, waitFor } from '@/tests/test-utils'
import { faker } from '@faker-js/faker'
import type { ReactNode } from 'react'
import { addressExBuilder, safeInfoBuilder } from '@/tests/builders/safe'
import { chainBuilder } from '@/tests/builders/chains'
import { SafeScopeProvider } from '../SafeScopeProvider'
import { TxFlowSafeReporterContext } from '../txFlowSafe'
import { POLLING_INTERVAL } from '@/config/constants'
import { useSafeScope, useSafeScopeControls } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { hasActiveScope } from '@safe-global/views/components/tx-flow/safe-scope/activeScope'
import * as safesApi from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import * as useChainsHooks from '@/hooks/useChains'
import * as safeCoreSDK from '@/hooks/coreSDK/safeCoreSDK'
import * as web3 from '@/hooks/wallets/web3'
import { WalletContext } from '@/components/common/WalletProvider/WalletContext'
import { useSigner } from '@/hooks/wallets/useWallet'
import { connectedWalletBuilder, walletContextBuilder } from '@/tests/builders/wallet'

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/safes', async () => ({
  ...(await vi.importActual('@safe-global/store/gateway/AUTO_GENERATED/safes')),
  useSafesGetSafeV1Query: vi.fn(),
}))
vi.mock('@/hooks/wallets/web3', () => ({
  createWeb3ReadOnly: vi.fn(),
}))

// `trackError` is exported as a live binding, which `vi.spyOn` can't redefine on the required
// module object — mock it at module scope the same way `useInitSafeCoreSDK.test.ts` does.
const mockTrackError = vi.fn()
vi.mock('@/services/exceptions', async () => ({
  ...(await vi.importActual('@/services/exceptions')),
  trackError: (...args: unknown[]) => mockTrackError(...args),
}))

const sepolia = chainBuilder().with({ chainId: '11155111', l2: false, zk: false }).build()
const polygon = chainBuilder().with({ chainId: '137', l2: true, zk: false }).build()
const chainsById: Record<string, typeof sepolia> = { [sepolia.chainId]: sepolia, [polygon.chainId]: polygon }

// `implementation` is non-optional on `SafeState`, but `safeInfoBuilder()`'s default leaves it
// `undefined` — override it so `safe.implementation.value` (mirroring `useInitSafeCoreSDK`) doesn't crash.
const safeA = safeInfoBuilder().with({ chainId: sepolia.chainId, implementation: addressExBuilder().build() }).build()
const safeB = safeInfoBuilder().with({ chainId: polygon.chainId, implementation: addressExBuilder().build() }).build()
// Same chain as `safeA`, different address — for the same-chain switch test.
const safeC = safeInfoBuilder().with({ chainId: sepolia.chainId, implementation: addressExBuilder().build() }).build()
const safesByAddress: Record<string, typeof safeA> = {
  [safeA.address.value]: safeA,
  [safeB.address.value]: safeB,
  [safeC.address.value]: safeC,
}

const mockQuery = safesApi.useSafesGetSafeV1Query as Mock
const mockCreateProvider = web3.createWeb3ReadOnly as Mock
let initSafeSDKSpy: MockInstance

const useProbe = () => ({ scope: useSafeScope(), controls: useSafeScopeControls() })

const wrapperWith = (initial?: { chainId: string; safeAddress: string }) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <SafeScopeProvider initial={initial}>{children}</SafeScopeProvider>
  }

describe('SafeScopeProvider', () => {
  beforeEach(() => {
    vi.spyOn(useChainsHooks, 'useChain').mockImplementation((chainId: string) => chainsById[chainId])
    mockQuery.mockImplementation((args: { chainId: string; safeAddress: string } | symbol) =>
      typeof args === 'symbol'
        ? { currentData: undefined, error: undefined, isLoading: false, isFetching: false }
        : { currentData: safesByAddress[args.safeAddress], error: undefined, isLoading: false, isFetching: false },
    )
    mockCreateProvider.mockImplementation((chain: { chainId: string }) => ({ chainId: chain.chainId }))
    initSafeSDKSpy = vi
      .spyOn(safeCoreSDK, 'initSafeSDK')
      .mockImplementation(async ({ address }) => ({ sdkFor: address }) as never)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    mockTrackError.mockClear()
  })

  it('has no scope until setScope is called', () => {
    const { result } = renderHook(useProbe, { wrapper: wrapperWith() })
    expect(result.current.scope).toBeUndefined()
    expect(mockQuery).toHaveBeenLastCalledWith(expect.any(Symbol), expect.anything())
  })

  it('should, when it mounts with polling on, refetch the Safe info and then poll it', () => {
    renderHook(useProbe, {
      wrapper: wrapperWith({ chainId: safeA.chainId, safeAddress: safeA.address.value }),
    })
    expect(mockQuery).toHaveBeenLastCalledWith(
      { chainId: safeA.chainId, safeAddress: safeA.address.value },
      { pollingInterval: POLLING_INTERVAL, refetchOnMountOrArgChange: true },
    )
  })

  it('fetches the Safe info once when polling is turned off', () => {
    renderHook(useProbe, {
      wrapper: function Wrapper({ children }: { children: ReactNode }) {
        return (
          <SafeScopeProvider
            initial={{ chainId: safeA.chainId, safeAddress: safeA.address.value }}
            pollSafeInfo={false}
          >
            {children}
          </SafeScopeProvider>
        )
      },
    })
    expect(mockQuery).toHaveBeenLastCalledWith(
      { chainId: safeA.chainId, safeAddress: safeA.address.value },
      { pollingInterval: 0, refetchOnMountOrArgChange: false },
    )
  })

  it('resolves SafeState, provider and SDK for the initial target', async () => {
    const { result } = renderHook(useProbe, {
      wrapper: wrapperWith({ chainId: safeA.chainId, safeAddress: safeA.address.value }),
    })

    await waitFor(() => expect(result.current.scope?.sdk).toEqual({ sdkFor: safeA.address.value }))

    expect(result.current.scope).toMatchObject({
      chainId: safeA.chainId,
      safeAddress: safeA.address.value,
      scopeKey: `${safeA.chainId}:${safeA.address.value}`,
      safeLoaded: true,
      safeLoading: false,
      safe: { ...safeA, deployed: true },
      chain: sepolia,
      web3ReadOnly: { chainId: sepolia.chainId },
    })
    expect(initSafeSDKSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        chainId: safeA.chainId,
        address: safeA.address.value,
        version: safeA.version,
        isL2Chain: false,
        isZkChain: false,
      }),
    )
  })

  it('switching to a Safe on another chain rebuilds everything and never serves the old Safe', async () => {
    const { result } = renderHook(useProbe, {
      wrapper: wrapperWith({ chainId: safeA.chainId, safeAddress: safeA.address.value }),
    })
    await waitFor(() => expect(result.current.scope?.sdk).toEqual({ sdkFor: safeA.address.value }))
    const firstProvider = result.current.scope?.web3ReadOnly

    act(() => result.current.controls.setScope(safeB.chainId, safeB.address.value))

    // Synchronously after the switch: key and target already point at B, A's SDK is gone.
    expect(result.current.scope?.scopeKey).toBe(`${safeB.chainId}:${safeB.address.value}`)
    expect(result.current.scope?.sdk).toBeUndefined()
    expect(result.current.scope?.safe?.address.value).not.toBe(safeA.address.value)

    await waitFor(() => expect(result.current.scope?.sdk).toEqual({ sdkFor: safeB.address.value }))
    expect(result.current.scope?.web3ReadOnly).not.toBe(firstProvider)
    expect(result.current.scope?.web3ReadOnly).toEqual({ chainId: polygon.chainId })
    expect(initSafeSDKSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ address: safeB.address.value, isL2Chain: true }),
    )
  })

  it('never serves the previous chain provider for the new chain, not even for one render', async () => {
    const seen: { chainId?: string; providerChainId?: string }[] = []
    const { result } = renderHook(
      () => {
        const probe = useProbe()
        const provider = probe.scope?.web3ReadOnly as { chainId: string } | undefined
        seen.push({ chainId: probe.scope?.chainId, providerChainId: provider?.chainId })
        return probe
      },
      { wrapper: wrapperWith({ chainId: safeA.chainId, safeAddress: safeA.address.value }) },
    )
    await waitFor(() => expect(result.current.scope?.web3ReadOnly).toEqual({ chainId: sepolia.chainId }))

    act(() => result.current.controls.setScope(safeB.chainId, safeB.address.value))
    await waitFor(() => expect(result.current.scope?.web3ReadOnly).toEqual({ chainId: polygon.chainId }))

    const mismatched = seen.filter(({ chainId, providerChainId }) => providerChainId && providerChainId !== chainId)
    expect(mismatched).toEqual([])
  })

  it('resolves the picked parent Safe signer on the scoped chain for its children', async () => {
    const parentSafe = safeInfoBuilder().with({ chainId: polygon.chainId }).build()
    const defaultQuery = mockQuery.getMockImplementation()!
    mockQuery.mockImplementation((args: { chainId: string; safeAddress: string } | symbol) =>
      typeof args !== 'symbol' && args.safeAddress === parentSafe.address.value
        ? {
            currentData: args.chainId === polygon.chainId ? parentSafe : undefined,
            isLoading: false,
            isFetching: false,
          }
        : defaultQuery(args),
    )
    // The app-wide context sits outside the scope, with the wallet on another chain
    const wallet = connectedWalletBuilder().with({ chainId: sepolia.chainId }).build()
    const appWallet = walletContextBuilder()
      .with({ connectedWallet: wallet, signer: wallet, signerAddress: parentSafe.address.value })
      .build()

    const { result } = renderHook(useSigner, {
      wrapper: ({ children }: { children: ReactNode }) => (
        <WalletContext.Provider value={appWallet}>
          <SafeScopeProvider initial={{ chainId: safeB.chainId, safeAddress: safeB.address.value }}>
            {children}
          </SafeScopeProvider>
        </WalletContext.Provider>
      ),
    })

    await waitFor(() => expect(result.current?.isSafe).toBe(true))
    expect(result.current).toMatchObject({ address: parentSafe.address.value, chainId: polygon.chainId })
  })

  it('reports safeLoading=true while a mid-flow switch is in flight, even though isLoading alone is false', async () => {
    const { result } = renderHook(useProbe, {
      wrapper: wrapperWith({ chainId: safeA.chainId, safeAddress: safeA.address.value }),
    })
    await waitFor(() => expect(result.current.scope?.sdk).toEqual({ sdkFor: safeA.address.value }))

    // RTK Query reports `isLoading: false` once any result has ever resolved — simulate the
    // mid-flow switch to B: no data yet, but `isFetching: true`.
    mockQuery.mockImplementation((args: { chainId: string; safeAddress: string } | symbol) =>
      typeof args === 'symbol' || args.safeAddress !== safeB.address.value
        ? {
            currentData: safesByAddress[(args as { safeAddress: string }).safeAddress],
            error: undefined,
            isLoading: false,
            isFetching: false,
          }
        : { currentData: undefined, error: undefined, isLoading: false, isFetching: true },
    )

    act(() => result.current.controls.setScope(safeB.chainId, safeB.address.value))

    expect(result.current.scope?.safeLoading).toBe(true)
    expect(result.current.scope?.safeLoaded).toBe(false)
    expect(result.current.scope?.safe).toBeUndefined()

    // The switch to B re-ran the provider effect; flush its dynamic-import microtask inside act
    // so the resulting setWeb3ReadOnly lands before teardown (keeps the run act()-warning-free).
    await act(async () => {})
  })

  it('keeps safeLoading=false during a background poll of the SAME target (isFetching with data present)', async () => {
    const { result } = renderHook(useProbe, {
      wrapper: wrapperWith({ chainId: safeA.chainId, safeAddress: safeA.address.value }),
    })
    await waitFor(() => expect(result.current.scope?.sdk).toEqual({ sdkFor: safeA.address.value }))

    // Every 15s poll refetch sets `isFetching: true` while `currentData` stays populated —
    // that must NOT read as loading, or scoped consumers flicker on each poll.
    mockQuery.mockImplementation((args: { chainId: string; safeAddress: string } | symbol) =>
      typeof args === 'symbol'
        ? { currentData: undefined, error: undefined, isLoading: false, isFetching: false }
        : {
            currentData: safesByAddress[args.safeAddress],
            error: undefined,
            isLoading: false,
            isFetching: true,
          },
    )
    // Re-render with the poll's flags active (same target, nothing else changes).
    act(() => result.current.controls.setScope(safeA.chainId, safeA.address.value))

    expect(result.current.scope?.safeLoading).toBe(false)
    expect(result.current.scope?.safeLoaded).toBe(true)
    expect(result.current.scope?.safe?.address.value).toBe(safeA.address.value)
  })

  it('switching to a Safe on the SAME chain reuses the provider instance and only resets the SDK', async () => {
    const { result } = renderHook(useProbe, {
      wrapper: wrapperWith({ chainId: safeA.chainId, safeAddress: safeA.address.value }),
    })
    await waitFor(() => expect(result.current.scope?.sdk).toEqual({ sdkFor: safeA.address.value }))
    const firstProvider = result.current.scope?.web3ReadOnly
    const createProviderCallsBeforeSwitch = mockCreateProvider.mock.calls.length

    act(() => result.current.controls.setScope(safeC.chainId, safeC.address.value))

    // Same chain, same custom-RPC lookup → the provider effect's deps are unchanged, so it never
    // re-runs (no new `createWeb3ReadOnly` call): the SDK still resets for the new address though.
    expect(result.current.scope?.web3ReadOnly).toBe(firstProvider)
    expect(mockCreateProvider.mock.calls.length).toBe(createProviderCallsBeforeSwitch)
    expect(result.current.scope?.sdk).toBeUndefined()

    await waitFor(() => expect(result.current.scope?.sdk).toEqual({ sdkFor: safeC.address.value }))
    expect(result.current.scope?.web3ReadOnly).toBe(firstProvider)
    expect(initSafeSDKSpy).toHaveBeenLastCalledWith(expect.objectContaining({ address: safeC.address.value }))
  })

  it('passes the custom RPC for the scope chain to the provider', async () => {
    const customUrl = faker.internet.url()
    const { result } = renderHook(useProbe, {
      wrapper: wrapperWith({ chainId: safeB.chainId, safeAddress: safeB.address.value }),
      initialReduxState: {
        settings: { env: { rpc: { [safeB.chainId]: customUrl }, tenderly: { url: '', accessToken: '' } } } as never,
      },
    })
    await waitFor(() => expect(result.current.scope?.web3ReadOnly).toBeDefined())
    expect(mockCreateProvider).toHaveBeenCalledWith(polygon, customUrl)
  })

  it('reports an SDK init failure via safeError-free sdk=undefined and tracks it', async () => {
    initSafeSDKSpy.mockRejectedValue(new Error('boom'))
    const { result } = renderHook(useProbe, {
      wrapper: wrapperWith({ chainId: safeA.chainId, safeAddress: safeA.address.value }),
    })
    await waitFor(() => expect(mockTrackError).toHaveBeenCalledWith('105: Error connecting to the blockchain', 'boom'))
    expect(result.current.scope?.sdk).toBeUndefined()
    expect(result.current.scope?.safeLoaded).toBe(true)
  })

  it('clearScope drops the scope and the active counter follows mount/unmount', () => {
    expect(hasActiveScope()).toBe(false)
    const { result, unmount } = renderHook(useProbe, {
      wrapper: wrapperWith({ chainId: safeA.chainId, safeAddress: safeA.address.value }),
    })
    expect(hasActiveScope()).toBe(true)
    act(() => result.current.controls.clearScope())
    expect(result.current.scope).toBeUndefined()
    unmount()
    expect(hasActiveScope()).toBe(false)
  })

  describe('telling the topbar which Safe the open flow acts on', () => {
    const targetA = { chainId: safeA.chainId, safeAddress: safeA.address.value }

    const reportingWrapper = (report: Mock, initial?: typeof targetA) =>
      function Wrapper({ children }: { children: ReactNode }) {
        return (
          <TxFlowSafeReporterContext.Provider value={report}>
            <SafeScopeProvider initial={initial}>{children}</SafeScopeProvider>
          </TxFlowSafeReporterContext.Provider>
        )
      }

    it('reports its Safe inside the tx modal, follows a switch and clears it on unmount', () => {
      const report = vi.fn()
      const { result, unmount } = renderHook(useProbe, { wrapper: reportingWrapper(report, targetA) })
      expect(report).toHaveBeenLastCalledWith(targetA)

      act(() => result.current.controls.setScope(safeB.chainId, safeB.address.value))
      expect(report).toHaveBeenLastCalledWith({ chainId: safeB.chainId, safeAddress: safeB.address.value })

      unmount()
      expect(report).toHaveBeenLastCalledWith(undefined)
    })

    it('reports no Safe until a policy flow picks one', () => {
      const report = vi.fn()
      renderHook(useProbe, { wrapper: reportingWrapper(report) })
      expect(report).not.toHaveBeenCalledWith(expect.objectContaining({ chainId: expect.any(String) }))
    })

    it('does not let a nested scope override the flow Safe', () => {
      const report = vi.fn()
      const Nested = ({ children }: { children: ReactNode }) => (
        <TxFlowSafeReporterContext.Provider value={report}>
          <SafeScopeProvider initial={targetA}>
            <SafeScopeProvider initial={{ chainId: safeB.chainId, safeAddress: safeB.address.value }}>
              {children}
            </SafeScopeProvider>
          </SafeScopeProvider>
        </TxFlowSafeReporterContext.Provider>
      )
      renderHook(useProbe, { wrapper: Nested })
      expect(report).toHaveBeenCalledTimes(1)
      expect(report).toHaveBeenLastCalledWith(targetA)
    })

    it('reports nothing outside the tx modal', () => {
      // No reporter in context, e.g. a row of the Workspace queue: nothing to call, nothing thrown
      expect(() => renderHook(useProbe, { wrapper: wrapperWith(targetA) })).not.toThrow()
    })
  })

  it('leaves the active counter alone when armsSdkGuard is off', () => {
    const target = { chainId: safeA.chainId, safeAddress: safeA.address.value }
    const { unmount } = renderHook(useProbe, {
      wrapper: ({ children }: { children: ReactNode }) => (
        <SafeScopeProvider initial={target} armsSdkGuard={false}>
          {children}
        </SafeScopeProvider>
      ),
    })
    expect(hasActiveScope()).toBe(false)
    unmount()
    expect(hasActiveScope()).toBe(false)
  })
})
