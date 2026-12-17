import { ImplementationVersionState } from '@safe-global/store/gateway/types'
import { Gnosis_safe__factory } from '@safe-global/utils/types/contracts'
import { JsonRpcProvider, toBeHex } from 'ethers'
import Safe, {
  getMultiSendCallOnlyContract,
  getSafeContract,
  getSafeProxyFactoryContract,
  type SafeProvider,
} from '@safe-global/protocol-kit'
import type { SafeVersion } from '@safe-global/types-kit'
import {
  getMultiSendCallOnlyDeployments,
  getSafeL2SingletonDeployments,
  getSafeSingletonDeployments,
} from '@safe-global/safe-deployments'
import { initSafeSDK } from '../safeCoreSDK'
import { isValidSafeVersion } from '@safe-global/utils/services/contracts/utils'
import { resolveMultiSendCallOnlyAddress } from '@safe-global/utils/services/contracts/deploymentAddresses'
import {
  getL2MasterCopyVersionByCodeHash,
  isL2MasterCopyCodeHash,
} from '@safe-global/utils/services/contracts/deployments'
import { faker } from '@faker-js/faker'

const NON_SAFE_BYTECODE = '0x6080'

// The code-hash lookups keep their real behaviour unless a test fakes the bytecode of a custom L2 master copy
jest.mock('@safe-global/utils/services/contracts/deployments', () => {
  const actual = jest.requireActual('@safe-global/utils/services/contracts/deployments')
  return {
    __esModule: true,
    ...actual,
    isL2MasterCopyCodeHash: jest.fn(actual.isL2MasterCopyCodeHash),
    getL2MasterCopyVersionByCodeHash: jest.fn(actual.getL2MasterCopyVersionByCodeHash),
  }
})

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
    const MULTI_SEND_CALL_ONLY_130 = getMultiSendCallOnlyDeployments({ version: '1.3.0' })!.deployments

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
          contractNetworks: { [chainId]: { multiSendCallOnlyAddress: MULTI_SEND_CALL_ONLY_130.canonical!.address } },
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
          contractNetworks: { [chainId]: { multiSendCallOnlyAddress: MULTI_SEND_CALL_ONLY_130.canonical!.address } },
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
          contractNetworks: { [chainId]: { multiSendCallOnlyAddress: MULTI_SEND_CALL_ONLY_130.canonical!.address } },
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
          contractNetworks: { [chainId]: { multiSendCallOnlyAddress: MULTI_SEND_CALL_ONLY_130.eip155!.address } },
        })
      })
    })

    describe('MultiSendCallOnly address', () => {
      const multiSendCallOnly = (version: string) => getMultiSendCallOnlyDeployments({ version })!.deployments
      const l1Singleton = (version: string) => getSafeSingletonDeployments({ version })!.deployments
      const l2Singleton = (version: string) => getSafeL2SingletonDeployments({ version })!.deployments

      // The address that protocol-kit batches through with the contracts that initSafeSDK gave to Safe.init
      const getSdkMultiSendCallOnlyAddress = async (chainId: string, onChainVersion: SafeVersion): Promise<string> => {
        const [{ contractNetworks }] = jest.mocked(Safe.init).mock.calls[0]
        const safeProvider = {
          getChainId: async () => BigInt(chainId),
          getExternalProvider: () => ({}),
          getExternalSigner: async () => undefined,
          isContractDeployed: async () => true,
        } as unknown as SafeProvider
        const contract = await getMultiSendCallOnlyContract({
          safeProvider,
          safeVersion: onChainVersion,
          customContracts: contractNetworks?.[chainId],
        })
        return contract.getAddress()
      }

      it.each([
        {
          name: '1.3.0 Safe on Polygon',
          chainId: '137',
          version: '1.3.0',
          implementation: l2Singleton('1.3.0').canonical!.address,
          isZkChain: false,
          expected: multiSendCallOnly('1.3.0').canonical!.address,
        },
        {
          name: '1.3.0 Safe with the eip155 master copy on Optimism',
          chainId: '10',
          version: '1.3.0',
          implementation: l2Singleton('1.3.0').eip155!.address,
          isZkChain: false,
          expected: multiSendCallOnly('1.3.0').eip155!.address,
        },
        {
          name: '1.3.0 Safe with the canonical master copy on zkSync',
          chainId: '324',
          version: '1.3.0',
          implementation: l2Singleton('1.3.0').canonical!.address,
          isZkChain: true,
          expected: multiSendCallOnly('1.3.0').canonical!.address,
        },
        {
          name: '1.3.0 Safe with the zksync master copy on zkSync',
          chainId: '324',
          version: '1.3.0',
          implementation: l2Singleton('1.3.0').zksync!.address,
          isZkChain: true,
          expected: multiSendCallOnly('1.3.0').zksync!.address,
        },
        {
          name: '1.4.1 Safe on Polygon',
          chainId: '137',
          version: '1.4.1',
          implementation: l2Singleton('1.4.1').canonical!.address,
          isZkChain: false,
          expected: multiSendCallOnly('1.4.1').canonical!.address,
        },
        {
          name: '1.4.1 Safe with the zksync master copy on zkSync',
          chainId: '324',
          version: '1.4.1',
          implementation: l2Singleton('1.4.1').zksync!.address,
          isZkChain: true,
          expected: multiSendCallOnly('1.4.1').zksync!.address,
        },
        {
          name: '1.5.0 Safe on Polygon',
          chainId: '137',
          version: '1.5.0',
          implementation: l2Singleton('1.5.0').canonical!.address,
          isZkChain: false,
          expected: multiSendCallOnly('1.5.0').canonical!.address,
        },
        {
          name: '1.1.1 Safe on Ethereum',
          chainId: '1',
          version: '1.1.1',
          implementation: l1Singleton('1.1.1').canonical!.address,
          isZkChain: false,
          expected: multiSendCallOnly('1.3.0').canonical!.address,
        },
      ] as const)(
        'batches a $name through the MultiSendCallOnly of the shared resolver',
        async ({ chainId, version, implementation, isZkChain, expected }) => {
          const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
          mockProvider.getNetwork = jest.fn().mockReturnValue({ chainId: BigInt(chainId) })

          await initSafeSDK({
            provider: mockProvider,
            chainId,
            address: toBeHex('0x1', 20),
            version,
            implementation,
            implementationVersionState: ImplementationVersionState.UP_TO_DATE,
            isL2Chain: chainId !== '1',
            isZkChain,
          })

          expect(resolveMultiSendCallOnlyAddress({ chainId, version, implementation, isZkChain })).toBe(expected)
          expect(await getSdkMultiSendCallOnlyAddress(chainId, version)).toBe(expected)
        },
      )

      it('batches a 1.4.1 Safe with the canonical master copy on zkSync through the canonical address without chain flags', async () => {
        const chainId = '324'
        const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
        mockProvider.getNetwork = jest.fn().mockReturnValue({ chainId: BigInt(chainId) })

        // A nested Safe gets no isL2Chain or isZkChain
        await initSafeSDK({
          provider: mockProvider,
          chainId,
          address: toBeHex('0x1', 20),
          version: '1.4.1',
          implementation: l2Singleton('1.4.1').canonical!.address,
          implementationVersionState: ImplementationVersionState.UP_TO_DATE,
        })

        expect(await getSdkMultiSendCallOnlyAddress(chainId, '1.4.1')).toBe(
          multiSendCallOnly('1.4.1').canonical!.address,
        )
      })

      describe('with a custom L2 master copy recognized by its bytecode', () => {
        const initWithCustomMasterCopy = async (chainId: string) => {
          const mockProvider = new JsonRpcProvider(undefined, undefined, { staticNetwork: true })
          mockProvider.getNetwork = jest.fn().mockReturnValue({ chainId: BigInt(chainId) })
          mockProvider.getCode = jest.fn().mockResolvedValue(NON_SAFE_BYTECODE)
          jest.mocked(isL2MasterCopyCodeHash).mockReturnValueOnce(true)
          jest.mocked(getL2MasterCopyVersionByCodeHash).mockReturnValueOnce('1.3.0+L2')

          await initSafeSDK({
            provider: mockProvider,
            chainId,
            address: toBeHex('0x1', 20),
            version: '1.3.0',
            implementation: faker.finance.ethereumAddress(),
            implementationVersionState: ImplementationVersionState.UNKNOWN,
            isL2Chain: true,
            isZkChain: false,
          })
        }

        it('batches through the MultiSendCallOnly that the chain lists first', async () => {
          await initWithCustomMasterCopy('10')

          expect(await getSdkMultiSendCallOnlyAddress('10', '1.3.0')).toBe(multiSendCallOnly('1.3.0').eip155!.address)
        })

        it('keeps the canonical MultiSendCallOnly on a chain that safe-deployments does not list', async () => {
          await initWithCustomMasterCopy('99999999')

          expect(await getSdkMultiSendCallOnlyAddress('99999999', '1.3.0')).toBe(
            multiSendCallOnly('1.3.0').canonical!.address,
          )
        })

        it('keeps the canonical MultiSendCallOnly on an EraVM chain without the zk flag', async () => {
          const LENS = '232'
          await initWithCustomMasterCopy(LENS)

          expect(await getSdkMultiSendCallOnlyAddress(LENS, '1.3.0')).toBe(
            multiSendCallOnly('1.3.0').canonical!.address,
          )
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
          contractNetworks: { [chainId]: { multiSendCallOnlyAddress: MULTI_SEND_CALL_ONLY_130.canonical!.address } },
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
