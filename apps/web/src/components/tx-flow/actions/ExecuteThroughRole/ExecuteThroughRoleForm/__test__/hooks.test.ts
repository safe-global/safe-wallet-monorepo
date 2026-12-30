import type { Mock, MockInstance } from 'vitest'
import { createMockSafeTransaction } from '@/tests/transactions'
import { OperationType } from '@safe-global/types-kit'
import { Clearance, ExecutionOptions, fetchRolesMod, Status } from 'zodiac-roles-deployments'
import { waitFor, renderHook, mockWeb3Provider } from '@/tests/test-utils'

import { type ConnectedWallet } from '@/hooks/wallets/useOnboard'
import * as useSafeInfoHook from '@/hooks/useSafeInfo'
import * as wallet from '@/hooks/wallets/useWallet'
import * as onboardHooks from '@/hooks/wallets/useOnboard'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { type OnboardAPI } from '@web3-onboard/core'
import { AbiCoder, encodeBytes32String } from 'ethers'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { chainBuilder } from '@/tests/builders/chains'
import { useHasFeature } from '@/hooks/useChains'
import { useGasLimit, useRoles } from '../hooks'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { Errors } from '@/services/exceptions'
import { BaseError } from 'viem'
import type { Transaction } from '@safe-global/types-kit'

const mockChain = chainBuilder()
  .with({ features: [FEATURES.ZODIAC_ROLES, FEATURES.EIP1559] })
  .with({ chainId: '1' })
  .with({ shortName: 'eth' })
  .with({ chainName: 'Ethereum' })
  .with({ transactionService: 'https://tx.service.mock' })
  .build()

vi.mock('zodiac-roles-deployments', { spy: true })

// mock useCurrentChain
vi.mock('@/hooks/useChains', async () => ({
  ...(await vi.importActual('@/hooks/useChains')),
  useCurrentChain: vi.fn(() => mockChain),
  useHasFeature: vi.fn(),
}))

vi.mock('@/hooks/useChainId', () => ({
  useChainId: vi.fn().mockReturnValue(() => '1'),
}))

const mockLogError = vi.fn()
vi.mock('@/services/exceptions', async () => ({
  ...(await vi.importActual('@/services/exceptions')),
  logError: (...args: unknown[]) => mockLogError(...args),
}))

describe('useRoles', () => {
  let fetchRolesModMock: MockInstance

  const mockConnectedWalletAddress = (address: string) => {
    // Onboard
    vi.spyOn(onboardHooks, 'default').mockReturnValue({
      setChain: vi.fn(),
      state: {
        get: () => ({
          wallets: [
            {
              label: 'MetaMask',
              accounts: [{ address }],
              connected: true,
              chains: [{ id: '1' }],
            },
          ],
        }),
      },
    } as unknown as OnboardAPI)

    // Wallet
    vi.spyOn(wallet, 'default').mockReturnValue({
      chainId: '1',
      label: 'MetaMask',
      address,
    } as unknown as ConnectedWallet)
  }

  beforeEach(() => {
    vi.clearAllMocks()
    ;(useHasFeature as Mock).mockImplementation((feature) => mockChain.features.includes(feature))

    // Safe info
    vi.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
      safe: SAFE_INFO,
      safeAddress: SAFE_INFO.address.value,
      safeError: undefined,
      safeLoading: false,
      safeLoaded: true,
    }))

    mockWeb3Provider([])

    // Mock the Roles mod fetching function to return the test roles mod
    fetchRolesModMock = vi.mocked(fetchRolesMod).mockReturnValue(Promise.resolve(TEST_ROLES_MOD as any))
  })

  it('only fetches and offers roles if the feature is enabled', async () => {
    ;(useHasFeature as Mock).mockImplementation((feature) => feature !== FEATURES.ZODIAC_ROLES)
    mockConnectedWalletAddress(SAFE_INFO.owners[0].value) // connect as safe owner (not a role member)

    const safeTx = createMockSafeTransaction({
      to: ZERO_ADDRESS,
      data: '0xd0e30db0', // deposit()
      value: AbiCoder.defaultAbiCoder().encode(['uint256'], [123]),
      operation: OperationType.Call,
    })

    const { result } = renderHook(() => useRoles(safeTx))

    // no roles will be offered
    expect(result.current).toEqual([])
    // no fetch has been triggered
    expect(fetchRolesModMock).not.toHaveBeenCalled()
  })

  it('only offers roles if the user is a member of any role', async () => {
    mockConnectedWalletAddress(SAFE_INFO.owners[0].value) // connect as safe owner (not a role member)

    const safeTx = createMockSafeTransaction({
      to: ZERO_ADDRESS,
      data: '0xd0e30db0', // deposit()
      value: AbiCoder.defaultAbiCoder().encode(['uint256'], [123]),
      operation: OperationType.Call,
    })

    const { result } = renderHook(() => useRoles(safeTx))

    // wait for the Roles mod to be fetched & and the cache state update to be propagated
    await waitFor(() => {
      expect(fetchRolesModMock).toHaveBeenCalled()
    })
    await new Promise((resolve) => setTimeout(resolve, 25))

    // no role will be offered
    expect(result.current).toEqual([])
  })

  it('reports the role status correctly for allowed calls', async () => {
    mockConnectedWalletAddress(MEMBER_ADDRESS) // connect as a role member

    const safeTxOk = createMockSafeTransaction({
      to: WETH_ADDRESS,
      data: '0xd0e30db0', // deposit()
      value: '0',
      operation: OperationType.Call,
    })

    const { result } = renderHook(() => useRoles(safeTxOk))

    // wait for the Roles mod to be fetched & and the cache state update to be propagated
    await waitFor(() => {
      expect(fetchRolesModMock).toHaveBeenCalled()
    })
    await waitFor(() => expect(result.current).toHaveLength(1))

    expect(result.current[0].status).toBe(Status.Ok)
  })

  it('reports the role status correctly for calls that are not allowed', async () => {
    mockConnectedWalletAddress(MEMBER_ADDRESS) // connect as a role member

    const safeTxWrongTarget = createMockSafeTransaction({
      to: ZERO_ADDRESS,
      data: '0xd0e30db0', // deposit()
      value: '0',
      operation: OperationType.Call,
    })

    const { result } = renderHook(() => useRoles(safeTxWrongTarget))

    // wait for the Roles mod to be fetched & and the cache state update to be propagated
    await waitFor(() => {
      expect(fetchRolesModMock).toHaveBeenCalled()
    })
    await waitFor(() => expect(result.current).toHaveLength(1))

    expect(result.current[0].status).toBe(Status.TargetAddressNotAllowed)
  })
})

const ROLES_MOD_ADDRESS = '0x1234567890000000000000000000000000000000'
const MEMBER_ADDRESS = '0x1111111110000000000000000000000000000000'
const ROLE_KEY = encodeBytes32String('eth_wrapping')

const SAFE_INFO = extendedSafeInfoBuilder().build()
SAFE_INFO.modules = [{ value: ROLES_MOD_ADDRESS }]
SAFE_INFO.chainId = '1'

const lowercaseSafeAddress = SAFE_INFO.address.value.toLowerCase()

const WETH_ADDRESS = '0xfff9976782d46cc05630d1f6ebab18b2324d6b14'

const TEST_ROLES_MOD = {
  address: ROLES_MOD_ADDRESS,
  owner: lowercaseSafeAddress,
  avatar: lowercaseSafeAddress,
  target: lowercaseSafeAddress,
  multiSendAddresses: ['0x9641d764fc13c8b624c04430c7356c1c7c8102e2'],
  roles: [
    {
      key: ROLE_KEY,
      members: [MEMBER_ADDRESS],
      targets: [
        {
          address: '0xc36442b4a4522e871399cd717abdd847ab11fe88',
          clearance: Clearance.Function,
          executionOptions: ExecutionOptions.None,
          functions: [
            {
              selector: '0x49404b7c',
              wildcarded: false,
              executionOptions: ExecutionOptions.None,
            },
          ],
        },
        {
          address: WETH_ADDRESS, // WETH
          clearance: Clearance.Function,
          executionOptions: ExecutionOptions.None,
          functions: [
            {
              selector: '0x2e1a7d4d', // withdraw(uint256)
              wildcarded: true,
              executionOptions: ExecutionOptions.None,
            },
            {
              selector: '0xd0e30db0', // deposit()
              wildcarded: true,
              executionOptions: ExecutionOptions.Send,
            },
          ],
        },
      ],
    },
  ],
}

describe('useGasLimit', () => {
  const tx: Transaction = { to: WETH_ADDRESS, data: '0xd0e30db0', value: '0' }

  const renderWithRejectedEstimate = (error: unknown) => {
    const provider = mockWeb3Provider([])
    ;(provider.estimateGas as Mock).mockRejectedValue(error)
    return renderHook(() => useGasLimit(tx))
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns the estimate', async () => {
    mockWeb3Provider([])
    const { result } = renderHook(() => useGasLimit(tx))

    await waitFor(() => expect(result.current.gasLimit).toEqual(50_000n))
    expect(mockLogError).not.toHaveBeenCalled()
  })

  it('does not log a revert — the node answered, and the UI maps the GS code', async () => {
    const { result } = renderWithRejectedEstimate(
      Object.assign(new Error('execution reverted: "GS013"'), { code: 'CALL_EXCEPTION' }),
    )

    await waitFor(() => expect(result.current.gasLimitError).toBeDefined())
    expect(mockLogError).not.toHaveBeenCalled()
  })

  it('does not log a transient throttle from either client', async () => {
    const viemThrottle = new BaseError('outer', { cause: Object.assign(new BaseError('inner'), { code: -32005 }) })
    const { result } = renderWithRejectedEstimate(viemThrottle)
    await waitFor(() => expect(result.current.gasLimitError).toBeDefined())

    const ethersThrottle = Object.assign(new Error('too many requests'), {
      code: 'SERVER_ERROR',
      response: { statusCode: 429, statusMessage: 'Too Many Requests' },
    })
    const { result: ethersResult } = renderWithRejectedEstimate(ethersThrottle)
    await waitFor(() => expect(ethersResult.current.gasLimitError).toBeDefined())

    expect(mockLogError).not.toHaveBeenCalled()
  })

  it('still logs a genuine RPC failure as 612', async () => {
    const { result } = renderWithRejectedEstimate(new Error('HTTP request failed. Status: 500'))

    await waitFor(() => expect(result.current.gasLimitError).toBeDefined())
    expect(mockLogError).toHaveBeenCalledWith(
      Errors._612,
      expect.objectContaining({ message: 'HTTP request failed. Status: 500' }),
      expect.anything(),
    )
  })
})
