import { faker } from '@faker-js/faker'
import type { DelegatePage } from '@safe-global/store/gateway/AUTO_GENERATED/delegates'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { chainBuilder } from '@/tests/builders/chains'
import { mockWallet } from '@/tests/mocks/hooks'
import { fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import { useIsWalletProposerOfSafe } from '../useIsWalletProposerOfSafe'

jest.mock('@/hooks/wallets/useWallet', () => ({ __esModule: true, default: jest.fn() }))
jest.mock('@/hooks/useChains', () => ({ useChain: jest.fn() }))
jest.mock('@safe-global/store/gateway/AUTO_GENERATED/delegates', () => ({
  ...jest.requireActual('@safe-global/store/gateway/AUTO_GENERATED/delegates'),
  useDelegatesGetDelegatesV2Query: jest.fn(),
  useDelegatesGetDelegatesV3Query: jest.fn(),
}))

const { useDelegatesGetDelegatesV2Query, useDelegatesGetDelegatesV3Query } = jest.requireMock<
  Record<'useDelegatesGetDelegatesV2Query' | 'useDelegatesGetDelegatesV3Query', jest.Mock>
>('@safe-global/store/gateway/AUTO_GENERATED/delegates')
const { useChain } = jest.requireMock<Record<'useChain', jest.Mock>>('@/hooks/useChains')

const safe = { chainId: '1', address: fakerChecksummedAddress() }
const queryArg = { chainId: safe.chainId, safe: safe.address }

const transactionServiceChain = () => chainBuilder().with({ chainId: safe.chainId, features: [] }).build()
const queueServiceChain = () =>
  chainBuilder()
    .with({ chainId: safe.chainId, features: [FEATURES.QUEUE_SERVICE] })
    .build()

const delegatesPage = (delegate: string): DelegatePage => ({
  results: [{ delegate, delegator: fakerChecksummedAddress(), label: faker.word.noun() }],
})

describe('useIsWalletProposerOfSafe', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useDelegatesGetDelegatesV2Query.mockReturnValue({ currentData: undefined, isError: false })
    useDelegatesGetDelegatesV3Query.mockReturnValue({ currentData: undefined, isError: false })
  })

  it('should, when the connected wallet is a delegate of the Safe, return true', () => {
    const walletAddress = fakerChecksummedAddress()
    mockWallet({ address: walletAddress })
    useChain.mockReturnValue(transactionServiceChain())
    useDelegatesGetDelegatesV2Query.mockReturnValue({ currentData: delegatesPage(walletAddress), isError: false })

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe))

    expect(result.current).toBe(true)
  })

  it('should, when a delegate matches the connected wallet in another letter case, return true', () => {
    const walletAddress = fakerChecksummedAddress()
    mockWallet({ address: walletAddress })
    useChain.mockReturnValue(transactionServiceChain())
    useDelegatesGetDelegatesV2Query.mockReturnValue({
      currentData: delegatesPage(walletAddress.toLowerCase()),
      isError: false,
    })

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe))

    expect(result.current).toBe(true)
  })

  it('should, when the delegates of the Safe do not include the connected wallet, return false', () => {
    mockWallet({ address: fakerChecksummedAddress() })
    useChain.mockReturnValue(transactionServiceChain())
    useDelegatesGetDelegatesV2Query.mockReturnValue({
      currentData: delegatesPage(fakerChecksummedAddress()),
      isError: false,
    })

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe))

    expect(result.current).toBe(false)
  })

  it('should, when the delegates have not loaded yet, return undefined', () => {
    mockWallet({ address: fakerChecksummedAddress() })
    useChain.mockReturnValue(transactionServiceChain())
    useDelegatesGetDelegatesV2Query.mockReturnValue({ currentData: undefined, isError: false })

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe))

    expect(result.current).toBeUndefined()
  })

  it('should, when the delegates request failed, return false', () => {
    mockWallet({ address: fakerChecksummedAddress() })
    useChain.mockReturnValue(transactionServiceChain())
    useDelegatesGetDelegatesV2Query.mockReturnValue({ currentData: undefined, isError: true })

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe))

    expect(result.current).toBe(false)
  })

  it('should, when the chain uses the transaction service, request the delegates of the Safe from it', () => {
    mockWallet({ address: fakerChecksummedAddress() })
    useChain.mockReturnValue(transactionServiceChain())

    renderHook(() => useIsWalletProposerOfSafe(safe))

    expect(useDelegatesGetDelegatesV2Query).toHaveBeenLastCalledWith(queryArg, { skip: false })
    expect(useDelegatesGetDelegatesV3Query).toHaveBeenLastCalledWith(queryArg, { skip: true })
  })

  it('should, when the chain uses the queue service, request the delegates of the Safe from it', () => {
    const walletAddress = fakerChecksummedAddress()
    mockWallet({ address: walletAddress })
    useChain.mockReturnValue(queueServiceChain())
    useDelegatesGetDelegatesV3Query.mockReturnValue({ currentData: delegatesPage(walletAddress), isError: false })

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe))

    expect(useDelegatesGetDelegatesV3Query).toHaveBeenLastCalledWith(queryArg, { skip: false })
    expect(useDelegatesGetDelegatesV2Query).toHaveBeenLastCalledWith(queryArg, { skip: true })
    expect(result.current).toBe(true)
  })

  it('should, when told to skip, request no delegates and return undefined', () => {
    mockWallet({ address: fakerChecksummedAddress() })
    useChain.mockReturnValue(transactionServiceChain())

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe, { skip: true }))

    expect(useDelegatesGetDelegatesV2Query).toHaveBeenLastCalledWith(queryArg, { skip: true })
    expect(useDelegatesGetDelegatesV3Query).toHaveBeenLastCalledWith(queryArg, { skip: true })
    expect(result.current).toBeUndefined()
  })

  it('should, when no wallet is connected, request no delegates and return undefined', () => {
    mockWallet(null)
    useChain.mockReturnValue(transactionServiceChain())

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe))

    expect(useDelegatesGetDelegatesV2Query).toHaveBeenLastCalledWith(queryArg, { skip: true })
    expect(useDelegatesGetDelegatesV3Query).toHaveBeenLastCalledWith(queryArg, { skip: true })
    expect(result.current).toBeUndefined()
  })

  it('should, when the chain has not loaded yet, request no delegates and return undefined', () => {
    mockWallet({ address: fakerChecksummedAddress() })
    useChain.mockReturnValue(undefined)

    const { result } = renderHook(() => useIsWalletProposerOfSafe(safe))

    expect(useDelegatesGetDelegatesV2Query).toHaveBeenLastCalledWith(queryArg, { skip: true })
    expect(useDelegatesGetDelegatesV3Query).toHaveBeenLastCalledWith(queryArg, { skip: true })
    expect(result.current).toBeUndefined()
  })
})
