import type * as DelegatesModule from '@safe-global/utils/services/delegates'
import type { Mocked, MockedFunction } from 'vitest'
import { cleanupDelegateNotifications, removeDelegatesFromBackend, cleanupDelegateKeychain } from './utils'
import { Wallet } from 'ethers'
import { keyStorageService } from '@/src/services/key-storage'
import { getDelegateKeyId } from '@/src/utils/delegate'
import { type Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import { type Address } from '@/src/types/address'
import Logger from '@/src/utils/logger'
import { faker } from '@faker-js/faker'
import { chainBuilder } from '@safe-global/utils/tests/builders/chains'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { getDelegateTypedData } from '@safe-global/utils/services/delegates'

// Mock dependencies
vi.mock('@/src/services/key-storage')
vi.mock('@/src/utils/delegate')
vi.mock('@/src/utils/logger')
vi.mock('ethers')
vi.mock('@safe-global/utils/services/delegates', async () => {
  const actual = await vi.importActual<typeof DelegatesModule>('@safe-global/utils/services/delegates')
  return { ...actual, getDelegateTypedData: vi.fn(actual.getDelegateTypedData) }
})

const mockKeyStorageService = keyStorageService as Mocked<typeof keyStorageService>
const mockGetDelegateKeyId = getDelegateKeyId as MockedFunction<typeof getDelegateKeyId>
const mockLogger = Logger as Mocked<typeof Logger>
const mockGetDelegateTypedData = vi.mocked(getDelegateTypedData)

const withoutQueueService = () =>
  faker.helpers.arrayElements(Object.values(FEATURES).filter((feature) => feature !== FEATURES.QUEUE_SERVICE))

const transactionServiceChain = () => chainBuilder().with({ features: withoutQueueService() }).build()

const queueServiceChain = () =>
  chainBuilder()
    .with({ features: [...withoutQueueService(), FEATURES.QUEUE_SERVICE] })
    .build()

describe('useDelegateCleanup utils', () => {
  const mockOwnerAddress = '0x123456789abcdef' as Address
  const mockDelegateAddress1 = '0xabcdef123456789' as Address
  const mockDelegateAddress2 = '0xfedcba987654321' as Address
  const mockDelegateAddresses = [mockDelegateAddress1, mockDelegateAddress2]
  const mockChains: Chain[] = [
    {
      chainId: '1',
      chainName: 'Ethereum',
      description: 'Ethereum Mainnet',
      l2: false,
      isTestnet: false,
      zk: false,
      nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18, logoUri: '' },
      transactionService: 'https://safe-transaction-mainnet.safe.global',
      blockExplorerUriTemplate: { address: '', txHash: '', api: '' },
      ensRegistryAddress: '',
      recommendedMasterCopyVersion: '',
      disabledWallets: [],
      features: [],
      gasPrice: [],
      publicRpcUri: { authentication: 'NO_AUTHENTICATION', value: '' },
      rpcUri: { authentication: 'NO_AUTHENTICATION', value: '' },
      safeAppsRpcUri: { authentication: 'NO_AUTHENTICATION', value: '' },
      shortName: 'eth',
      theme: { textColor: '', backgroundColor: '' },
    } as unknown as Chain,
    {
      chainId: '137',
      chainName: 'Polygon',
      description: 'Polygon Mainnet',
      l2: true,
      isTestnet: false,
      zk: false,
      nativeCurrency: { name: 'MATIC', symbol: 'MATIC', decimals: 18, logoUri: '' },
      transactionService: 'https://safe-transaction-polygon.safe.global',
      blockExplorerUriTemplate: { address: '', txHash: '', api: '' },
      ensRegistryAddress: '',
      recommendedMasterCopyVersion: '',
      disabledWallets: [],
      features: [],
      gasPrice: [],
      publicRpcUri: { authentication: 'NO_AUTHENTICATION', value: '' },
      rpcUri: { authentication: 'NO_AUTHENTICATION', value: '' },
      safeAppsRpcUri: { authentication: 'NO_AUTHENTICATION', value: '' },
      shortName: 'matic',
      theme: { textColor: '', backgroundColor: '' },
    } as unknown as Chain,
  ]
  beforeEach(() => {
    vi.clearAllMocks()
    mockLogger.info = vi.fn()
    mockLogger.warn = vi.fn()
    mockLogger.error = vi.fn()
  })

  describe('cleanupDelegateNotifications', () => {
    const mockCleanupNotificationsForDelegate = vi.fn()

    it('should return success when no delegates provided', async () => {
      const result = await cleanupDelegateNotifications(mockOwnerAddress, [], mockCleanupNotificationsForDelegate)

      expect(result.success).toBe(true)
      expect(mockCleanupNotificationsForDelegate).not.toHaveBeenCalled()
    })

    it('should successfully cleanup notifications for all delegates', async () => {
      mockCleanupNotificationsForDelegate.mockResolvedValue({ success: true })

      const result = await cleanupDelegateNotifications(
        mockOwnerAddress,
        mockDelegateAddresses,
        mockCleanupNotificationsForDelegate,
      )

      expect(result.success).toBe(true)
      expect(mockCleanupNotificationsForDelegate).toHaveBeenCalledTimes(2)
      expect(mockCleanupNotificationsForDelegate).toHaveBeenCalledWith(mockOwnerAddress, mockDelegateAddress1)
      expect(mockCleanupNotificationsForDelegate).toHaveBeenCalledWith(mockOwnerAddress, mockDelegateAddress2)
    })

    it('should handle notification cleanup failures', async () => {
      mockCleanupNotificationsForDelegate
        .mockResolvedValueOnce({ success: true })
        .mockResolvedValueOnce({ success: false, error: { message: 'Network error' } })

      const result = await cleanupDelegateNotifications(
        mockOwnerAddress,
        mockDelegateAddresses,
        mockCleanupNotificationsForDelegate,
      )

      expect(result.success).toBe(false)
      expect(result.error).toContain('Network error')
      expect(result.failedDelegates).toContain(mockDelegateAddress2)
    })

    it('should handle exceptions during notification cleanup', async () => {
      mockCleanupNotificationsForDelegate.mockRejectedValue(new Error('API error'))

      const result = await cleanupDelegateNotifications(
        mockOwnerAddress,
        mockDelegateAddresses,
        mockCleanupNotificationsForDelegate,
      )

      expect(result.success).toBe(false)
      expect(result.error).toContain('API error')
      expect(result.failedDelegates).toEqual(mockDelegateAddresses)
    })
  })

  describe('removeDelegatesFromBackend', () => {
    const mockOwnerWallet = new Wallet('0x123')
    const mockDeleteDelegate = vi.fn()
    const mockSign = vi.fn()

    beforeEach(() => {
      // Signing now derives from the raw EIP-712 digest via signingKey.sign()
      mockSign.mockReturnValue({ serialized: '0xsignature' })
      Object.defineProperty(mockOwnerWallet, 'signingKey', { value: { sign: mockSign }, configurable: true })
      mockDeleteDelegate.mockResolvedValue({})
    })

    it('should return success when no delegates provided', async () => {
      const result = await removeDelegatesFromBackend(
        mockOwnerAddress,
        [],
        mockOwnerWallet,
        mockChains,
        mockDeleteDelegate,
      )

      expect(result.success).toBe(true)
      expect(mockDeleteDelegate).not.toHaveBeenCalled()
    })

    it('should successfully remove delegates from all chains', async () => {
      const resultPromise = removeDelegatesFromBackend(
        mockOwnerAddress,
        mockDelegateAddresses,
        mockOwnerWallet,
        mockChains,
        mockDeleteDelegate,
      )

      // Fast-forward through all timers (delays between delegates and chains)
      await vi.advanceTimersByTimeAsync(10000)

      const result = await resultPromise

      expect(result.success).toBe(true)
      // 2 delegates * 2 chains = 4 calls
      expect(mockDeleteDelegate).toHaveBeenCalledTimes(4)
    })

    it('should call deleteDelegate with the chain, delegate address and signed dto', async () => {
      const resultPromise = removeDelegatesFromBackend(
        mockOwnerAddress,
        [mockDelegateAddress1],
        mockOwnerWallet,
        mockChains,
        mockDeleteDelegate,
      )

      await vi.advanceTimersByTimeAsync(10000)

      await resultPromise

      expect(mockDeleteDelegate).toHaveBeenCalledWith(mockChains[0], mockDelegateAddress1, {
        delegator: mockOwnerAddress,
        signature: '0xsignature',
      })
      expect(mockDeleteDelegate).toHaveBeenCalledWith(mockChains[1], mockDelegateAddress1, {
        delegator: mockOwnerAddress,
        signature: '0xsignature',
      })
    })

    it('should sign queue service typed data with the delete action on chains with QUEUE_SERVICE', async () => {
      const chain = queueServiceChain()

      const resultPromise = removeDelegatesFromBackend(
        mockOwnerAddress,
        [mockDelegateAddress1],
        mockOwnerWallet,
        [chain],
        mockDeleteDelegate,
      )

      await vi.advanceTimersByTimeAsync(10000)

      const result = await resultPromise

      expect(result.success).toBe(true)
      expect(mockGetDelegateTypedData).toHaveBeenCalledWith(chain, mockDelegateAddress1, null, 'delete')
      expect(mockGetDelegateTypedData).toHaveReturnedWith(
        expect.objectContaining({
          domain: expect.objectContaining({ name: 'Safe Queue Service', chainId: Number(chain.chainId) }),
          message: expect.objectContaining({ delegateAddress: mockDelegateAddress1, action: 'delete' }),
        }),
      )
      expect(mockDeleteDelegate).toHaveBeenCalledWith(chain, mockDelegateAddress1, {
        delegator: mockOwnerAddress,
        signature: '0xsignature',
      })
    })

    it('should sign transaction service typed data on chains without QUEUE_SERVICE', async () => {
      const chain = transactionServiceChain()

      const resultPromise = removeDelegatesFromBackend(
        mockOwnerAddress,
        [mockDelegateAddress1],
        mockOwnerWallet,
        [chain],
        mockDeleteDelegate,
      )

      await vi.advanceTimersByTimeAsync(10000)

      const result = await resultPromise

      expect(result.success).toBe(true)
      expect(mockGetDelegateTypedData).toHaveBeenCalledWith(chain, mockDelegateAddress1, null, 'delete')
      expect(mockGetDelegateTypedData).toHaveReturnedWith(
        expect.objectContaining({
          domain: { name: 'Safe Transaction Service', version: '1.0', chainId: Number(chain.chainId) },
          message: { delegateAddress: mockDelegateAddress1, totp: expect.any(Number) },
        }),
      )
      expect(mockDeleteDelegate).toHaveBeenCalledWith(chain, mockDelegateAddress1, {
        delegator: mockOwnerAddress,
        signature: '0xsignature',
      })
    })

    it('should handle API failures and retry', async () => {
      mockDeleteDelegate.mockRejectedValueOnce(new Error('429 rate limit')).mockResolvedValue({})

      const resultPromise = removeDelegatesFromBackend(
        mockOwnerAddress,
        [mockDelegateAddress1],
        mockOwnerWallet,
        [mockChains[0]],
        mockDeleteDelegate,
      )

      // Fast-forward through all timers (retry delays and delegation delays)
      await vi.advanceTimersByTimeAsync(10000)

      const result = await resultPromise

      expect(result.success).toBe(true)
      expect(mockDeleteDelegate).toHaveBeenCalledTimes(2) // First call fails, second succeeds
    })

    it('should handle persistent API failures', async () => {
      mockDeleteDelegate.mockReset().mockRejectedValue(new Error('Persistent error'))

      const resultPromise = removeDelegatesFromBackend(
        mockOwnerAddress,
        [mockDelegateAddress1],
        mockOwnerWallet,
        [mockChains[0]],
        mockDeleteDelegate,
      )

      // Fast-forward through all timers (retry delays and delegation delays)
      await vi.advanceTimersByTimeAsync(10000)

      const result = await resultPromise

      expect(result.success).toBe(false)
      expect(result.error).toContain('Failed to remove 1 out of 1 delegates')
      expect(result.failedDelegates).toContain(mockDelegateAddress1)
    })
  })

  describe('cleanupDelegateKeychain', () => {
    beforeEach(() => {
      mockGetDelegateKeyId.mockReturnValue('mock-key-id')
      mockKeyStorageService.removePrivateKey.mockResolvedValue()
    })

    it('should return success when no delegates provided', async () => {
      const result = await cleanupDelegateKeychain(mockOwnerAddress, [])

      expect(result.success).toBe(true)
      expect(mockKeyStorageService.removePrivateKey).not.toHaveBeenCalled()
    })

    it('should successfully remove all delegate keys from keychain', async () => {
      const result = await cleanupDelegateKeychain(mockOwnerAddress, mockDelegateAddresses)

      expect(result.success).toBe(true)
      expect(mockKeyStorageService.removePrivateKey).toHaveBeenCalledTimes(2)
      expect(mockGetDelegateKeyId).toHaveBeenCalledWith(mockOwnerAddress, mockDelegateAddress1)
      expect(mockGetDelegateKeyId).toHaveBeenCalledWith(mockOwnerAddress, mockDelegateAddress2)
    })

    it('should handle keychain removal failures gracefully', async () => {
      mockKeyStorageService.removePrivateKey.mockResolvedValueOnce().mockRejectedValueOnce(new Error('Keychain error'))

      const result = await cleanupDelegateKeychain(mockOwnerAddress, mockDelegateAddresses)

      expect(result.success).toBe(true) // Should still succeed as keychain cleanup is not critical
      expect(result.failedDelegates).toContain(mockDelegateAddress2)
    })

    it('should handle unexpected errors during keychain cleanup', async () => {
      mockKeyStorageService.removePrivateKey.mockRejectedValue(new Error('Unexpected error'))

      const result = await cleanupDelegateKeychain(mockOwnerAddress, mockDelegateAddresses)

      expect(result.success).toBe(true) // Should still succeed as keychain cleanup is not critical
      expect(result.failedDelegates).toEqual(mockDelegateAddresses)
    })
  })
})
