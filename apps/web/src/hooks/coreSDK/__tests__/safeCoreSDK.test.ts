import type { Mock } from 'vitest'
import { ImplementationVersionState } from '@safe-global/store/gateway/types'
import { Gnosis_safe__factory } from '@safe-global/utils/types/contracts'
import { JsonRpcProvider, toBeHex } from 'ethers'
import Safe, { getSafeContract, getSafeProxyFactoryContract } from '@safe-global/protocol-kit'
import { initSafeSDK } from '../safeCoreSDK'
import { isValidSafeVersion } from '@safe-global/utils/services/contracts/utils'
import { faker } from '@faker-js/faker'

const NON_SAFE_BYTECODE = '0x6080'

vi.mock('@/services/contracts/safeContracts', async () => {
  return {
    ...(await vi.importActual('@/services/contracts/safeContracts')),
  }
})

vi.mock('@safe-global/utils/types/contracts', async () => {
  return {
    ...(await vi.importActual('@safe-global/utils/types/contracts')),
  }
})

vi.mock('@safe-global/protocol-kit', async () => {
  return {
    ...(await vi.importActual('@safe-global/protocol-kit')),
    default: {
      init: vi.fn(),
    },
    getSafeContract: vi.fn(),
    getSafeProxyFactoryContract: vi.fn(),
  }
})

vi.mock('@safe-global/utils/types/contracts', async () => {
  return {
    ...(await vi.importActual('@safe-global/utils/types/contracts')),
    _esModule: true,
    Gnosis_safe__factory: {
      connect: vi.fn().mockReturnValue({ VERSION: vi.fn() }),
    },
  }
})

describe('safeCoreSDK', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('isValidSafeVersion', () => {
    it('should return true for valid versions', () => {
      expect(isValidSafeVersion('1.3.0')).toBe(true)

      expect(isValidSafeVersion('1.2.0')).toBe(true)

      expect(isValidSafeVersion('1.1.1')).toBe(true)

      expect(isValidSafeVersion('1.3.0+L2')).toBe(true)
    })
    it('should return false for invalid versions', () => {
      expect(isValidSafeVersion('1.3.1')).toBe(false)

      expect(isValidSafeVersion('1.4.0')).toBe(false)

      expect(isValidSafeVersion('1.0.0')).toBe(true)

      expect(isValidSafeVersion('0.0.1')).toBe(false)

      expect(isValidSafeVersion('')).toBe(false)

      expect(isValidSafeVersion()).toBe(false)
    })
  })

  describe('initSafeSDK', () => {
    const MAINNET_MASTER_COPY = '0xd9Db270c1B5E3Bd161E8c8503c55cEABeE709552' // L1
    const POLYGON_MASTER_COPY = '0x3E5c63644E683549055b9Be8653de26E0B4CD36E' // L2

    ;(getSafeProxyFactoryContract as Mock).mockImplementation(async () => {
      return await Promise.resolve({
        getAddress: vi.fn(),
        proxyCreationCode: vi.fn(),
        createProxy: vi.fn(),
        encode: vi.fn(),
        estimateGas: vi.fn(),
      })
    })
    ;(getSafeContract as Mock).mockImplementation(async () => {
      return await Promise.resolve({
        setup: vi.fn(),
        getVersion: vi.fn(),
        getAddress: vi.fn(),
        getNonce: vi.fn(),
        getThreshold: vi.fn(),
        getOwners: vi.fn(),
        isOwner: vi.fn(),
        getTransactionHash: vi.fn(),
        approvedHashes: vi.fn(),
        approveHash: vi.fn(),
        getModules: vi.fn(),
        isModuleEnabled: vi.fn(),
        isValidTransaction: vi.fn(),
        execTransaction: vi.fn(),
        encode: vi.fn(),
        estimateGas: vi.fn(),
      })
    })

    describe('Supported contracts', () => {
      it('should return an SDK instance', async () => {
        const chainId = '1'
        const version = '1.3.0'

        const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
        mockProvider.getNetwork = vi.fn().mockReturnValue({ chainId: BigInt(chainId) })

        await initSafeSDK({
          provider: mockProvider,
          chainId,
          address: toBeHex('0x1', 20),
          version,
          implementation: MAINNET_MASTER_COPY,
          implementationVersionState: ImplementationVersionState.UP_TO_DATE,
        })

        expect(Safe.init).toHaveBeenCalled()
      })

      it('should return an L1 SDK instance for mainnet', async () => {
        const chainId = '1'
        const version = '1.3.0'

        const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
        mockProvider.getNetwork = vi.fn().mockReturnValue({ chainId: BigInt(chainId) })

        await initSafeSDK({
          provider: mockProvider,
          chainId,
          address: toBeHex('0x1', 20),
          version,
          implementation: MAINNET_MASTER_COPY,
          implementationVersionState: ImplementationVersionState.UP_TO_DATE,
        })

        expect(Safe.init).toHaveBeenCalledWith({
          isL1SafeSingleton: true,
          provider: expect.anything(),
          safeAddress: expect.anything(),
        })
      })

      it('should return an L2 SDK instance for L2 chain', async () => {
        const chainId = '137' // Polygon
        const version = '1.3.0'

        const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
        mockProvider.getNetwork = vi.fn().mockReturnValue({ chainId: BigInt(chainId) })

        await initSafeSDK({
          provider: mockProvider,
          chainId,
          address: toBeHex('0x1', 20),
          version: `${version}+L2`,
          implementation: POLYGON_MASTER_COPY,
          implementationVersionState: ImplementationVersionState.UP_TO_DATE,
        })

        expect(Safe.init).toHaveBeenCalledWith({
          isL1SafeSingleton: false,
          provider: expect.anything(),
          safeAddress: expect.anything(),
        })
      })

      it('should return an L1 SDK instance for legacy Safes, regardless of chain', async () => {
        const chainId = '137' // Polygon
        const version = '1.0.0'

        const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
        mockProvider.getNetwork = vi.fn().mockReturnValue({ chainId: BigInt(chainId) })

        await initSafeSDK({
          provider: mockProvider,
          chainId,
          address: toBeHex('0x1', 20),
          version,
          implementation: POLYGON_MASTER_COPY,
          implementationVersionState: ImplementationVersionState.OUTDATED,
        })

        expect(Safe.init).toHaveBeenCalledWith({
          isL1SafeSingleton: true,
          provider: expect.anything(),
          safeAddress: expect.anything(),
        })
      })

      it('should return an L1 SDK instance for a canonical mastercopy on optimism', async () => {
        const chainId = '10' // Optimism mainnet
        const version = '1.3.0'

        const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
        mockProvider.getNetwork = vi.fn().mockReturnValue({ chainId: BigInt(chainId) })

        await initSafeSDK({
          provider: mockProvider,
          chainId,
          address: toBeHex('0x1', 20),
          version,
          implementation: MAINNET_MASTER_COPY,
          implementationVersionState: ImplementationVersionState.UNKNOWN,
        })

        expect(Safe.init).toHaveBeenCalledWith({
          isL1SafeSingleton: true,
          provider: expect.anything(),
          safeAddress: expect.anything(),
        })
      })
    })

    describe('Unsupported contracts', () => {
      // Note: backend returns a null version for unsupported contracts
      it('should retrieve the Safe version from the contract if not provided', async () => {
        const chainId = '1'

        const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
        mockProvider.getNetwork = vi.fn().mockReturnValue({ chainId: BigInt(chainId) })
        const safeContract = Gnosis_safe__factory.connect(MAINNET_MASTER_COPY, mockProvider)
        vi.mocked(safeContract.VERSION).mockResolvedValueOnce('1.3.0')

        await initSafeSDK({
          provider: mockProvider,
          chainId: '1',
          address: toBeHex('0x1', 20),
          version: null, // Indexer returns null if unsupported contract version
          implementation: MAINNET_MASTER_COPY,
          implementationVersionState: ImplementationVersionState.UNKNOWN,
        })

        expect(safeContract.VERSION).toHaveBeenCalled()
      })

      it('should return an L1 SDK instance for L1 contracts not deployed on mainnet', async () => {
        const chainId = '137' // Polygon

        const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
        mockProvider.getNetwork = vi.fn().mockReturnValue({ chainId: BigInt(chainId) })
        const safeContract = Gnosis_safe__factory.connect(MAINNET_MASTER_COPY, mockProvider)
        vi.mocked(safeContract.VERSION).mockResolvedValueOnce('1.3.0')

        await initSafeSDK({
          provider: mockProvider,
          chainId,
          address: toBeHex('0x1', 20),
          version: null,
          implementation: MAINNET_MASTER_COPY,
          implementationVersionState: ImplementationVersionState.UNKNOWN,
        })

        expect(Safe.init).toHaveBeenCalledWith({
          isL1SafeSingleton: true,
          provider: expect.anything(),
          safeAddress: expect.anything(),
        })
      })

      it('should return undefined for unsupported mastercopies', async () => {
        const chainId = '1'

        const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
        mockProvider.getNetwork = vi.fn().mockReturnValue({ chainId: BigInt(chainId) })
        mockProvider.getCode = vi.fn().mockResolvedValue(NON_SAFE_BYTECODE)
        const unknownMasterCopy = faker.finance.ethereumAddress()
        const warn = vi.spyOn(console, 'warn')

        const sdk = await initSafeSDK({
          provider: mockProvider,
          chainId,
          address: MAINNET_MASTER_COPY,
          version: null,
          implementation: unknownMasterCopy,
          implementationVersionState: ImplementationVersionState.UNKNOWN,
        })

        expect(sdk).toBeUndefined()
        expect(warn).toHaveBeenCalledWith(
          `[SafeSDK] Mastercopy at ${unknownMasterCopy} is not a recognized L2 mastercopy`,
        )
      })
    })

    it('should return undefined if provider does not match safe', async () => {
      const chainId = '1'
      const safeChainId = '100'

      const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
      mockProvider.getNetwork = vi.fn().mockReturnValue({ chainId: BigInt(chainId) })

      const sdk = await initSafeSDK({
        provider: mockProvider,
        chainId: safeChainId,
        address: toBeHex('0x1', 20),
        version: null,
        implementation: '0xinvalid',
        implementationVersionState: ImplementationVersionState.UNKNOWN,
      })

      expect(sdk).toBeUndefined()
    })
  })
})
