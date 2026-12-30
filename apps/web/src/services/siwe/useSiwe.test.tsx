import { renderHook, act } from '@testing-library/react'
import type { AbstractProvider } from 'ethers'
import { useSiwe } from './useSiwe'
import type { ConnectedWallet } from '@/hooks/wallets/useOnboard'
import { rememberRpcEndpoint, WALLET_RPC_ENDPOINT_INFO } from '@/hooks/wallets/rpcEndpointInfo'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'

const mockLogError = vi.fn()
vi.mock('../exceptions', () => ({
  logError: (...args: unknown[]) => mockLogError(...args),
}))

const mockFetchNonce = vi.fn()
const mockVerify = vi.fn()
vi.mock('@safe-global/store/gateway/AUTO_GENERATED/auth', () => ({
  useLazyAuthGetNonceV1Query: () => [mockFetchNonce],
  useAuthVerifyV1Mutation: () => [mockVerify],
}))

const mockUseWeb3 = vi.fn()
vi.mock('@/hooks/wallets/web3ReadOnly', () => ({
  useWeb3: () => mockUseWeb3(),
}))

const mockUseWallet = vi.fn()
vi.mock('@/hooks/wallets/useWallet', () => ({
  default: () => mockUseWallet(),
}))

const mockCreateWeb3 = vi.fn()
vi.mock('@/hooks/wallets/web3', () => ({
  createWeb3: (provider: unknown) => mockCreateWeb3(provider),
}))

describe('useSiwe', () => {
  const walletProvider = { request: vi.fn() }
  const wallet = { label: 'MetaMask', provider: walletProvider } as unknown as ConnectedWallet

  const buildProvider = () => {
    const signer = {
      address: '0x0000000000000000000000000000000000000abc',
      signMessage: vi.fn().mockResolvedValue('0xsig'),
    }
    return {
      getNetwork: vi.fn().mockResolvedValue({ chainId: 1n }),
      getSigner: vi.fn().mockResolvedValue(signer),
      send: vi.fn(),
    }
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockFetchNonce.mockResolvedValue({ data: { nonce: 'nonce-123' } })
    mockVerify.mockReturnValue({ data: true })
    mockUseWallet.mockReturnValue(wallet)
  })

  it('signs in using the chain-matched provider when available', async () => {
    const provider = buildProvider()
    mockUseWeb3.mockReturnValue(provider)

    const { result } = renderHook(() => useSiwe())
    await act(async () => {
      await result.current.signIn()
    })

    expect(mockCreateWeb3).not.toHaveBeenCalled()
    expect(provider.getSigner).toHaveBeenCalled()
    expect(mockVerify).toHaveBeenCalledWith(
      expect.objectContaining({ siweDto: expect.objectContaining({ signature: '0xsig' }) }),
    )
  })

  it('builds a provider from the wallet when none is available (wallet on wrong chain)', async () => {
    // useWeb3 is undefined when the wallet is on a chain other than the current one.
    mockUseWeb3.mockReturnValue(undefined)
    const fallbackProvider = buildProvider()
    mockCreateWeb3.mockReturnValue(fallbackProvider)

    const { result } = renderHook(() => useSiwe())
    await act(async () => {
      await result.current.signIn()
    })

    expect(mockCreateWeb3).toHaveBeenCalledWith(walletProvider)
    expect(fallbackProvider.getSigner).toHaveBeenCalled()
    expect(mockVerify).toHaveBeenCalledWith(
      expect.objectContaining({ siweDto: expect.objectContaining({ signature: '0xsig' }) }),
    )
  })

  it('attributes a sign-in failure to the wallet provider', async () => {
    const provider = buildProvider()
    provider.getSigner.mockRejectedValue(new Error('user provider unreachable'))
    rememberRpcEndpoint(provider as unknown as AbstractProvider, WALLET_RPC_ENDPOINT_INFO)
    mockUseWeb3.mockReturnValue(provider)

    const { result } = renderHook(() => useSiwe())
    await act(async () => {
      await expect(result.current.signIn()).rejects.toThrow('user provider unreachable')
    })

    expect(mockLogError).toHaveBeenCalledWith(ErrorCodes._640, undefined, { rpcEndpointKind: 'wallet' })
  })

  it.each([
    ['MetaMask', 'MetaMask Tx Signature: User denied message signature.'],
    ['a bare reply', 'Rejected'],
    ['EIP-1193', 'user rejected action (action="signMessage", code=ACTION_REJECTED, version=6.13.0)'],
  ])('does not tag a declined signature (%s) as a wallet endpoint failure', async (_label, message) => {
    const provider = buildProvider()
    const signer = await provider.getSigner()
    signer.signMessage.mockRejectedValue(new Error(message))
    rememberRpcEndpoint(provider as unknown as AbstractProvider, WALLET_RPC_ENDPOINT_INFO)
    mockUseWeb3.mockReturnValue(provider)

    const { result } = renderHook(() => useSiwe())
    await act(async () => {
      await expect(result.current.signIn()).rejects.toThrow(message)
    })

    expect(mockLogError).toHaveBeenCalledWith(ErrorCodes._640, undefined, undefined)
  })

  it('does nothing when no wallet is connected', async () => {
    mockUseWallet.mockReturnValue(null)
    mockUseWeb3.mockReturnValue(undefined)

    const { result } = renderHook(() => useSiwe())
    await act(async () => {
      await result.current.signIn()
    })

    expect(mockCreateWeb3).not.toHaveBeenCalled()
    expect(mockVerify).not.toHaveBeenCalled()
  })
})
