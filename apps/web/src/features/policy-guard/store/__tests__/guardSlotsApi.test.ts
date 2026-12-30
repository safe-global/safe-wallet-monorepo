import type { Mock, MockedFunction } from 'vitest'
import type { JsonRpcProvider } from 'ethers'
import { delay, http, HttpResponse } from 'msw'
import { apiSliceWithChainsConfig, chainsAdapter, chainsInitialState } from '@safe-global/store/gateway'
import { CONFIG_SERVICE_KEY } from '@/config/constants'
import { GATEWAY_URL } from '@/config/gateway'
import { makeStore } from '@/store'
import { chainBuilder } from '@/tests/builders/chains'
import { server } from '@/tests/server'
import { getReadOnlyProvider } from '@/hooks/wallets/getReadOnlyProvider'
import { GUARD_STORAGE_SLOT, MODULE_GUARD_STORAGE_SLOT } from '../../public/constants'
import { guardSlotsApi } from '../guardSlotsApi'

vi.mock('@/hooks/wallets/getReadOnlyProvider', () => ({ getReadOnlyProvider: vi.fn() }))
vi.mock('@/services/exceptions', () => ({ logError: vi.fn() }))

const mockGetProvider = getReadOnlyProvider as MockedFunction<typeof getReadOnlyProvider>
const GUARD = '0x5202B1ebE100812437d47eae769e155945fbba6a'
const SAFE = '0x3333333333333333333333333333333333333333'
const slotOf = (address: string) => `0x${'0'.repeat(24)}${address.slice(2).toLowerCase()}`
const sepolia = chainBuilder().with({ chainId: '11155111' }).build()

const setupStore = async (chains = [sepolia]) => {
  const store = makeStore()
  await store.dispatch(
    apiSliceWithChainsConfig.util.upsertQueryData(
      'getChainsConfigV2',
      CONFIG_SERVICE_KEY,
      chainsAdapter.setAll(chainsInitialState, chains),
    ),
  )
  return store
}

const mockChainList = (answer: () => Promise<unknown[]>) => {
  const onRequest = vi.fn(answer)
  server.use(http.get(`${GATEWAY_URL}/v2/chains`, async () => HttpResponse.json({ results: await onRequest() })))
  return onRequest
}

const mockStorage = (getStorage: Mock) =>
  mockGetProvider.mockResolvedValue({ getStorage } as unknown as JsonRpcProvider)

const read = (store: Awaited<ReturnType<typeof setupStore>>, txHistoryTag = '1') =>
  store.dispatch(
    guardSlotsApi.endpoints.getGuardSlots.initiate({ chainId: '11155111', safeAddress: SAFE, txHistoryTag }),
  )

describe('guardSlotsApi.getGuardSlots', () => {
  beforeEach(() => {
    mockGetProvider.mockReset()
  })

  it('reads both guard slots of the Safe', async () => {
    const store = await setupStore()
    const getStorage = vi.fn().mockResolvedValue(slotOf(GUARD))
    mockStorage(getStorage)
    await expect(read(store).unwrap()).resolves.toEqual({ txGuard: GUARD, moduleGuard: GUARD })
    expect(getStorage).toHaveBeenCalledWith(SAFE, GUARD_STORAGE_SLOT)
    expect(getStorage).toHaveBeenCalledWith(SAFE, MODULE_GUARD_STORAGE_SLOT)
  })

  it('reads through the custom RPC given in the args', async () => {
    const store = await setupStore()
    mockStorage(vi.fn().mockResolvedValue(slotOf(GUARD)))
    await store
      .dispatch(
        guardSlotsApi.endpoints.getGuardSlots.initiate({
          chainId: '11155111',
          safeAddress: SAFE,
          txHistoryTag: '1',
          customRpc: 'https://custom.rpc',
        }),
      )
      .unwrap()
    expect(mockGetProvider).toHaveBeenCalledWith(sepolia, 'https://custom.rpc')
  })

  it('reads again when the custom RPC changes', async () => {
    const store = await setupStore()
    const getStorage = vi.fn().mockResolvedValue(slotOf(GUARD))
    mockStorage(getStorage)
    const args = { chainId: '11155111', safeAddress: SAFE, txHistoryTag: '1' }
    await store.dispatch(guardSlotsApi.endpoints.getGuardSlots.initiate(args)).unwrap()
    await store
      .dispatch(guardSlotsApi.endpoints.getGuardSlots.initiate({ ...args, customRpc: 'https://custom.rpc' }))
      .unwrap()
    expect(getStorage).toHaveBeenCalledTimes(4)
  })

  it('reads once for many subscribers of the same Safe', async () => {
    const store = await setupStore()
    const getStorage = vi.fn().mockResolvedValue(slotOf(GUARD))
    mockStorage(getStorage)
    await Promise.all([read(store).unwrap(), read(store).unwrap(), read(store).unwrap()])
    expect(getStorage).toHaveBeenCalledTimes(2)
  })

  it('reads again after the Safe executes a transaction', async () => {
    const store = await setupStore()
    const getStorage = vi.fn().mockResolvedValue(slotOf(GUARD))
    mockStorage(getStorage)
    await read(store, '1').unwrap()
    await read(store, '2').unwrap()
    expect(getStorage).toHaveBeenCalledTimes(4)
  })

  it('returns an error when the chain has no RPC', async () => {
    const store = await setupStore()
    mockGetProvider.mockResolvedValue(undefined)
    await expect(read(store).unwrap()).rejects.toBeInstanceOf(Error)
  })

  it('waits for a chain list that is still loading, without a second request', async () => {
    const onChainListRequest = mockChainList(async () => {
      await delay(100)
      return [sepolia]
    })
    mockStorage(vi.fn().mockResolvedValue(slotOf(GUARD)))
    const store = makeStore()
    store.dispatch(apiSliceWithChainsConfig.endpoints.getChainsConfigV2.initiate(CONFIG_SERVICE_KEY))

    const guardSlots = await read(store).unwrap()

    expect(guardSlots.moduleGuard).toBe(GUARD)
    expect(onChainListRequest).toHaveBeenCalledTimes(1)
  })

  it('loads the chain list again on a refetch after it failed to load', async () => {
    const onChainListRequest = mockChainList(async () => [sepolia]).mockResolvedValueOnce([])
    mockStorage(vi.fn().mockResolvedValue(slotOf(GUARD)))
    const subscription = read(makeStore())
    await expect(subscription.unwrap()).rejects.toThrow('Chain config not found')

    const { data } = await subscription.refetch()

    expect(data?.moduleGuard).toBe(GUARD)
    expect(onChainListRequest).toHaveBeenCalledTimes(2)
  })

  it('returns an error when the chain config is missing', async () => {
    const store = await setupStore([])
    await expect(read(store).unwrap()).rejects.toBeInstanceOf(Error)
    expect(mockGetProvider).not.toHaveBeenCalled()
  })

  it('returns the read error', async () => {
    const store = await setupStore()
    const rpcError = new Error('rpc down')
    mockStorage(vi.fn().mockRejectedValue(rpcError))
    await expect(read(store).unwrap()).rejects.toBe(rpcError)
  })

  it('keeps the previous error on the entry while it is read again', async () => {
    const store = await setupStore()
    const rpcError = new Error('rpc down')
    let resolveRetry: (value: string) => void = () => {}
    const retried = new Promise<string>((resolve) => (resolveRetry = resolve))
    mockStorage(vi.fn().mockRejectedValueOnce(rpcError).mockRejectedValueOnce(rpcError).mockReturnValue(retried))
    const args = { chainId: '11155111', safeAddress: SAFE, txHistoryTag: '1' }
    const subscription = store.dispatch(guardSlotsApi.endpoints.getGuardSlots.initiate(args))
    await subscription.unwrap().catch(() => {})

    const retry = subscription.refetch()
    await new Promise((resolve) => setTimeout(resolve, 0))
    const pending = guardSlotsApi.endpoints.getGuardSlots.select(args)(store.getState())
    expect(pending.status).toBe('pending')
    expect(pending.error).toBe(rpcError)

    resolveRetry(slotOf(GUARD))
    await retry
  })
})
