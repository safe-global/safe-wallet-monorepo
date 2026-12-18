import { ImplementationVersionState } from '@safe-global/store/gateway/types'
import { Gnosis_safe__factory } from '@safe-global/utils/types/contracts'
import { JsonRpcProvider, toBeHex } from 'ethers'
import Safe, { getSafeContract, getSafeProxyFactoryContract } from '@safe-global/protocol-kit'
import { initSafeSDK } from '../safeCoreSDK'
import { isValidSafeVersion } from '@safe-global/utils/services/contracts/utils'
import * as deployments from '@safe-global/utils/services/contracts/deployments'
import { resolveMultiSendCallOnlyAddress } from '@safe-global/utils/services/contracts/deploymentLookups'
import { PayMethod } from '@safe-global/utils/features/counterfactual/types'
import { PendingSafeStatus } from '@safe-global/utils/features/counterfactual/store/types'
import { faker } from '@faker-js/faker'

const NON_SAFE_BYTECODE = '0x6080'

jest.mock('@/services/contracts/safeContracts', () => {
  return {
    __esModule: true,
    ...jest.requireActual('@/services/contracts/safeContracts'),
  }
})

jest.mock('@safe-global/utils/types/contracts', () => {
  return {
    __esModule: true,
    ...jest.requireActual('@safe-global/utils/types/contracts'),
  }
})

jest.mock('@safe-global/utils/services/contracts/deployments', () => {
  return {
    __esModule: true,
    ...jest.requireActual('@safe-global/utils/services/contracts/deployments'),
  }
})

jest.mock('@safe-global/protocol-kit', () => {
  return {
    ...jest.requireActual('@safe-global/protocol-kit'),
    __esModule: true,
    default: {
      init: jest.fn(),
    },
    getSafeContract: jest.fn(),
    getSafeProxyFactoryContract: jest.fn(),
  }
})

jest.mock('@safe-global/utils/types/contracts', () => {
  return {
    ...jest.requireActual('@safe-global/utils/types/contracts'),
    _esModule: true,
    Gnosis_safe__factory: {
      connect: jest.fn().mockReturnValue({ VERSION: jest.fn() }),
    },
  }
})

describe('safeCoreSDK', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  afterEach(() => {
    jest.restoreAllMocks()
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
    const MULTI_SEND_CALL_ONLY_130 = '0x40A2aCCbd92BCA938b02010E17A5b8929b49130D'
    const EIP155_MULTI_SEND_CALL_ONLY_130 = '0xA1dabEF33b3B82c7814B6D82A79e50F4AC44102B'

    ;(getSafeProxyFactoryContract as jest.Mock).mockImplementation(async () => {
      return await Promise.resolve({
        getAddress: jest.fn(),
        proxyCreationCode: jest.fn(),
        createProxy: jest.fn(),
        encode: jest.fn(),
        estimateGas: jest.fn(),
      })
    })
    ;(getSafeContract as jest.Mock).mockImplementation(async () => {
      return await Promise.resolve({
        setup: jest.fn(),
        getVersion: jest.fn(),
        getAddress: jest.fn(),
        getNonce: jest.fn(),
        getThreshold: jest.fn(),
        getOwners: jest.fn(),
        isOwner: jest.fn(),
        getTransactionHash: jest.fn(),
        approvedHashes: jest.fn(),
        approveHash: jest.fn(),
        getModules: jest.fn(),
        isModuleEnabled: jest.fn(),
        isValidTransaction: jest.fn(),
        execTransaction: jest.fn(),
        encode: jest.fn(),
        estimateGas: jest.fn(),
      })
    })

    describe('Supported contracts', () => {
      it('should return an SDK instance', async () => {
        const chainId = '1'
        const version = '1.3.0'

        const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
        mockProvider.getNetwork = jest.fn().mockReturnValue({ chainId: BigInt(chainId) })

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
        mockProvider.getNetwork = jest.fn().mockReturnValue({ chainId: BigInt(chainId) })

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
          contractNetworks: { [chainId]: { multiSendCallOnlyAddress: MULTI_SEND_CALL_ONLY_130 } },
        })
      })

      it('should return an L2 SDK instance for L2 chain', async () => {
        const chainId = '137' // Polygon
        const version = '1.3.0'

        const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
        mockProvider.getNetwork = jest.fn().mockReturnValue({ chainId: BigInt(chainId) })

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
          contractNetworks: { [chainId]: { multiSendCallOnlyAddress: MULTI_SEND_CALL_ONLY_130 } },
        })
      })

      it('should return an L1 SDK instance for legacy Safes, regardless of chain', async () => {
        const chainId = '137' // Polygon
        const version = '1.0.0'

        const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
        mockProvider.getNetwork = jest.fn().mockReturnValue({ chainId: BigInt(chainId) })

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
        mockProvider.getNetwork = jest.fn().mockReturnValue({ chainId: BigInt(chainId) })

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
          contractNetworks: { [chainId]: { multiSendCallOnlyAddress: EIP155_MULTI_SEND_CALL_ONLY_130 } },
        })
      })
    })

    describe('Unsupported contracts', () => {
      // Note: backend returns a null version for unsupported contracts
      it('should retrieve the Safe version from the contract if not provided', async () => {
        const chainId = '1'

        const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
        mockProvider.getNetwork = jest.fn().mockReturnValue({ chainId: BigInt(chainId) })
        const safeContract = Gnosis_safe__factory.connect(MAINNET_MASTER_COPY, mockProvider)
        jest.mocked(safeContract.VERSION).mockResolvedValueOnce('1.3.0')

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
        mockProvider.getNetwork = jest.fn().mockReturnValue({ chainId: BigInt(chainId) })
        const safeContract = Gnosis_safe__factory.connect(MAINNET_MASTER_COPY, mockProvider)
        jest.mocked(safeContract.VERSION).mockResolvedValueOnce('1.3.0')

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
          contractNetworks: { [chainId]: { multiSendCallOnlyAddress: MULTI_SEND_CALL_ONLY_130 } },
        })
      })

      it('should return undefined for unsupported mastercopies', async () => {
        const chainId = '1'

        const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
        mockProvider.getNetwork = jest.fn().mockReturnValue({ chainId: BigInt(chainId) })
        mockProvider.getCode = jest.fn().mockResolvedValue(NON_SAFE_BYTECODE)
        const unknownMasterCopy = faker.finance.ethereumAddress()
        const warn = jest.spyOn(console, 'warn')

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

    describe('MultiSendCallOnly address', () => {
      const SEPOLIA = '11155111'
      const ZKSYNC_ERA = '324'
      const L1_MASTER_COPY_130 = MAINNET_MASTER_COPY
      const L2_MASTER_COPY_130 = POLYGON_MASTER_COPY
      const L2_ZKSYNC_MASTER_COPY_130 = '0x1727c2c531cf966f902E5927b98490fDFb3b2b70'
      const L1_MASTER_COPY_141 = '0x41675C099F32341bf84BFc5382aF534df5C7461a'
      const L2_MASTER_COPY_141 = '0x29fcB43b46531BcA003ddC8FCB67FFE91900C762'
      const L2_MASTER_COPY_150 = '0xEdd160fEBBD92E350D4D398fb636302fccd67C7e'
      const ZKSYNC_MULTI_SEND_CALL_ONLY_130 = '0xf220D3b4DFb23C4ade8C88E526C1353AbAcbC38F'
      const MULTI_SEND_CALL_ONLY_141 = '0x9641d764fc13c8B624c04430C7356C1C7C8102e2'
      const MULTI_SEND_CALL_ONLY_150 = '0xA83c336B20401Af773B6219BA5027174338D1836'

      const createProvider = (chainId: string): JsonRpcProvider => {
        const provider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
        provider.getNetwork = jest.fn().mockReturnValue({ chainId: BigInt(chainId) })
        return provider
      }

      const multiSendCallOnlyPassedToSafeInit = (chainId: string): string | undefined =>
        jest.mocked(Safe.init).mock.calls[0][0].contractNetworks?.[chainId]?.multiSendCallOnlyAddress

      it.each([
        ['1.3.0 L2 master copy on Polygon', '137', '1.3.0+L2', L2_MASTER_COPY_130, MULTI_SEND_CALL_ONLY_130],
        ['1.3.0 L1 master copy on Sepolia', SEPOLIA, '1.3.0', L1_MASTER_COPY_130, EIP155_MULTI_SEND_CALL_ONLY_130],
        ['1.4.1 L2 master copy on Sepolia', SEPOLIA, '1.4.1+L2', L2_MASTER_COPY_141, MULTI_SEND_CALL_ONLY_141],
        ['1.5.0 L2 master copy on Sepolia', SEPOLIA, '1.5.0+L2', L2_MASTER_COPY_150, MULTI_SEND_CALL_ONLY_150],
        [
          '1.3.0 canonical master copy on zkSync Era',
          ZKSYNC_ERA,
          '1.3.0+L2',
          L2_MASTER_COPY_130,
          MULTI_SEND_CALL_ONLY_130,
        ],
        [
          '1.3.0 zksync master copy on zkSync Era',
          ZKSYNC_ERA,
          '1.3.0+L2',
          L2_ZKSYNC_MASTER_COPY_130,
          ZKSYNC_MULTI_SEND_CALL_ONLY_130,
        ],
      ])('passes the shared MultiSendCallOnly for a %s', async (_, chainId, version, implementation, expected) => {
        await initSafeSDK({
          provider: createProvider(chainId),
          chainId,
          address: toBeHex('0x1', 20),
          version,
          implementation,
          implementationVersionState: ImplementationVersionState.UP_TO_DATE,
          isL2Chain: true,
          isZkChain: chainId === ZKSYNC_ERA,
        })

        expect(multiSendCallOnlyPassedToSafeInit(chainId)).toBe(expected)
        expect(multiSendCallOnlyPassedToSafeInit(chainId)).toBe(
          resolveMultiSendCallOnlyAddress({ chainId, safeVersion: version, implementation }),
        )
      })

      it('passes the canonical MultiSendCallOnly for a nested 1.4.1 Safe with a canonical master copy on zkSync Era', async () => {
        await initSafeSDK({
          provider: createProvider(ZKSYNC_ERA),
          chainId: ZKSYNC_ERA,
          address: toBeHex('0x1', 20),
          version: '1.4.1',
          implementation: L1_MASTER_COPY_141,
          implementationVersionState: ImplementationVersionState.UP_TO_DATE,
        })

        expect(Safe.init).toHaveBeenCalledWith({
          isL1SafeSingleton: false,
          provider: expect.anything(),
          safeAddress: expect.anything(),
          contractNetworks: { [ZKSYNC_ERA]: { multiSendCallOnlyAddress: MULTI_SEND_CALL_ONLY_141 } },
        })
      })

      it('keeps the addresses of a recognised L2 master copy that safe-deployments does not list', async () => {
        const chainId = '137'
        const unknownMasterCopy = faker.finance.ethereumAddress()
        const provider = createProvider(chainId)
        provider.getCode = jest.fn().mockResolvedValue(NON_SAFE_BYTECODE)
        jest.spyOn(deployments, 'isL2MasterCopyCodeHash').mockReturnValue(true)
        jest.spyOn(deployments, 'getL2MasterCopyVersionByCodeHash').mockReturnValue('1.3.0+L2')

        await initSafeSDK({
          provider,
          chainId,
          address: toBeHex('0x1', 20),
          version: '1.3.0',
          implementation: unknownMasterCopy,
          implementationVersionState: ImplementationVersionState.UNKNOWN,
        })

        expect(Safe.init).toHaveBeenCalledWith({
          isL1SafeSingleton: false,
          provider: expect.anything(),
          safeAddress: expect.anything(),
          contractNetworks: {
            [chainId]: {
              ...deployments.resolveChainAgnosticContractAddresses(chainId, '1.3.0+L2', true, 'canonical'),
              safeSingletonAddress: unknownMasterCopy,
            },
          },
        })
      })

      it('passes no contract addresses for an undeployed 1.3.0 Safe', async () => {
        await initSafeSDK({
          provider: createProvider(SEPOLIA),
          chainId: SEPOLIA,
          address: toBeHex('0x1', 20),
          version: '1.3.0',
          implementation: L1_MASTER_COPY_130,
          implementationVersionState: ImplementationVersionState.UP_TO_DATE,
          undeployedSafe: {
            status: { status: PendingSafeStatus.AWAITING_EXECUTION, type: PayMethod.PayLater },
            props: {
              safeAccountConfig: { owners: [faker.finance.ethereumAddress()], threshold: 1 },
              safeDeploymentConfig: { saltNonce: '0', safeVersion: '1.3.0' },
            },
          },
        })

        expect(Safe.init).toHaveBeenCalledWith({
          isL1SafeSingleton: false,
          provider: expect.anything(),
          predictedSafe: expect.anything(),
        })
      })
    })

    it('should return undefined if provider does not match safe', async () => {
      const chainId = '1'
      const safeChainId = '100'

      const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
      mockProvider.getNetwork = jest.fn().mockReturnValue({ chainId: BigInt(chainId) })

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
