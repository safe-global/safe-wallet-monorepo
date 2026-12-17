import { ImplementationVersionState } from '@safe-global/store/gateway/types'
import type Safe from '@safe-global/protocol-kit'
import { getMultiSendCallOnlyDeployments, getSafeL2SingletonDeployments } from '@safe-global/safe-deployments'
import { _getMinimumMultiSendCallOnlyVersion, getReadOnlyMultiSendCallOnlyContract } from '../safeContracts'
import { isValidMasterCopy, _getValidatedGetContractProps } from '@safe-global/utils/services/contracts/safeContracts'
import { getAndValidateSafeSDK } from '@/services/tx/tx-sender/sdk'

jest.mock('@/services/tx/tx-sender/sdk', () => ({
  getAndValidateSafeSDK: jest.fn(),
  getSafeProvider: jest.fn(),
}))

describe('safeContracts', () => {
  describe('isValidMasterCopy', () => {
    it('returns false if the implementation is unknown', async () => {
      const isValid = isValidMasterCopy(ImplementationVersionState.UNKNOWN)

      expect(isValid).toBe(false)
    })

    it('returns true if the implementation is up-to-date', async () => {
      const isValid = isValidMasterCopy(ImplementationVersionState.UP_TO_DATE)

      expect(isValid).toBe(true)
    })

    it('returns true if the implementation is outdated', async () => {
      const isValid = isValidMasterCopy(ImplementationVersionState.OUTDATED)

      expect(isValid).toBe(true)
    })
  })
  describe('getValidatedGetContractProps', () => {
    it('should return the correct props', () => {
      expect(_getValidatedGetContractProps('1.1.1')).toEqual({
        safeVersion: '1.1.1',
      })

      expect(_getValidatedGetContractProps('1.2.0')).toEqual({
        safeVersion: '1.2.0',
      })

      expect(_getValidatedGetContractProps('1.3.0')).toEqual({
        safeVersion: '1.3.0',
      })

      expect(_getValidatedGetContractProps('1.3.0+L2')).toEqual({
        safeVersion: '1.3.0',
      })
    })
    it('should throw if the Safe version is invalid', () => {
      expect(() => _getValidatedGetContractProps('1.3.1')).toThrow('1.3.1 is not a valid Safe account version')

      expect(() => _getValidatedGetContractProps('1.4.0')).toThrow('1.4.0 is not a valid Safe account version')

      expect(() => _getValidatedGetContractProps('0.0.1')).toThrow('0.0.1 is not a valid Safe account version')

      expect(() => _getValidatedGetContractProps('')).toThrow(' is not a valid Safe account version')
    })
  })

  describe('_getMinimumMultiSendCallOnlyVersion', () => {
    it('should return the initial version if the Safe version is null', () => {
      expect(_getMinimumMultiSendCallOnlyVersion(null)).toBe('1.3.0')
    })

    it('should return the initial version if the Safe version is lower than the initial version', () => {
      expect(_getMinimumMultiSendCallOnlyVersion('1.0.0')).toBe('1.3.0')
    })

    it('should return the Safe version if the Safe version is higher than the initial version', () => {
      expect(_getMinimumMultiSendCallOnlyVersion('1.4.1')).toBe('1.4.1')
    })
  })

  describe('getReadOnlyMultiSendCallOnlyContract', () => {
    const ZKSYNC = '324'
    const UNLISTED_CHAIN = '99999999'
    const UNKNOWN_MASTER_COPY = '0x000000000000000000000000000000000000dEaD'
    const multiSendCallOnly = (version: string) => getMultiSendCallOnlyDeployments({ version })!.deployments
    const l2Singleton = (version: string) => getSafeL2SingletonDeployments({ version })!.deployments

    const mockSafeSdkOnChain = (chainId: string) => {
      const safeProvider = {
        getChainId: async () => BigInt(chainId),
        getExternalProvider: () => ({}),
        getExternalSigner: async () => undefined,
        isContractDeployed: async () => true,
      }
      jest
        .mocked(getAndValidateSafeSDK)
        .mockReturnValue({ getSafeProvider: () => safeProvider, getContractVersion: () => '1.3.0' } as unknown as Safe)
    }

    it.each([
      {
        name: 'a 1.4.1 Safe with the canonical master copy on zkSync',
        chainId: ZKSYNC,
        version: '1.4.1',
        implementation: l2Singleton('1.4.1').canonical!.address,
        isZkChain: true,
        expected: multiSendCallOnly('1.4.1').canonical!.address,
      },
      {
        name: 'a 1.4.1 Safe with an unknown master copy on zkSync',
        chainId: ZKSYNC,
        version: '1.4.1',
        implementation: UNKNOWN_MASTER_COPY,
        isZkChain: true,
        expected: multiSendCallOnly('1.4.1').zksync!.address,
      },
      {
        // protocol-kit's default would be the zksync address that the chain lists first
        name: 'a 1.4.1 Safe with an unknown master copy on zkSync without the zk flag',
        chainId: ZKSYNC,
        version: '1.4.1',
        implementation: UNKNOWN_MASTER_COPY,
        isZkChain: false,
        expected: multiSendCallOnly('1.4.1').canonical!.address,
      },
      {
        // protocol-kit has no address for a chain that safe-deployments does not list
        name: 'a 1.4.1 Safe on a chain that safe-deployments does not list',
        chainId: UNLISTED_CHAIN,
        version: '1.4.1',
        implementation: l2Singleton('1.4.1').canonical!.address,
        isZkChain: false,
        expected: multiSendCallOnly('1.4.1').canonical!.address,
      },
      {
        name: 'a 1.3.0 Safe with the canonical master copy on zkSync',
        chainId: ZKSYNC,
        version: '1.3.0',
        implementation: l2Singleton('1.3.0').canonical!.address,
        isZkChain: true,
        expected: multiSendCallOnly('1.3.0').canonical!.address,
      },
      {
        name: 'a 1.3.0 Safe with the zksync master copy on zkSync',
        chainId: ZKSYNC,
        version: '1.3.0',
        implementation: l2Singleton('1.3.0').zksync!.address,
        isZkChain: true,
        expected: multiSendCallOnly('1.3.0').zksync!.address,
      },
      {
        // The shared resolver gives no address, so protocol-kit's default stays
        name: 'a 1.3.0 Safe with an unknown master copy on zkSync',
        chainId: ZKSYNC,
        version: '1.3.0',
        implementation: UNKNOWN_MASTER_COPY,
        isZkChain: true,
        expected: multiSendCallOnly('1.3.0').zksync!.address,
      },
    ])('batches $name through the MultiSendCallOnly of the shared resolver', async (row) => {
      mockSafeSdkOnChain(row.chainId)

      const contract = await getReadOnlyMultiSendCallOnlyContract(
        row.version,
        row.chainId,
        row.implementation,
        row.isZkChain,
      )

      expect(contract.getAddress()).toBe(row.expected)
    })
  })
})
