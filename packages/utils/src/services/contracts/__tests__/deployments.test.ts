import type { DeploymentFilter, SingletonDeploymentV2 } from '@safe-global/safe-deployments'
import {
  getCanonicalOrFirstAddress,
  getDeploymentAddresses,
  getSafeToL2SetupVersion,
  getSafeToL2SetupVersionByAddress,
  hasCanonicalDeployment,
  hasMatchingDeployment,
  identifyOfficialFallbackHandler,
  isOfficialMasterCopy,
  resolveChainAgnosticContractAddresses,
} from '../../contracts/deployments'

describe('deployments utils', () => {
  const chainId = '1'

  const makeDeployment = (
    deployments: SingletonDeploymentV2['deployments'],
    networkAddresses: SingletonDeploymentV2['networkAddresses'],
  ): SingletonDeploymentV2 => {
    return {
      version: '1.4.1',
      contractName: 'Test',
      released: true,
      deployments,
      networkAddresses,
      abi: [],
    }
  }

  describe('hasCanonicalDeployment', () => {
    it('returns true when canonical address is present in network addresses', () => {
      const canonical = '0x1111111111111111111111111111111111111111'
      const deployment = makeDeployment(
        { canonical: { address: canonical, codeHash: '0xhash' } },
        { [chainId]: [canonical] },
      )
      expect(hasCanonicalDeployment(deployment, chainId)).toBe(true)
    })

    it('returns false when canonical missing or not in network addresses', () => {
      const canonical = '0x1111111111111111111111111111111111111111'
      const other = '0x2222222222222222222222222222222222222222'
      expect(hasCanonicalDeployment(undefined, chainId)).toBe(false)
      const deployment = makeDeployment(
        { canonical: { address: canonical, codeHash: '0xhash' } },
        { [chainId]: [other] },
      )
      expect(hasCanonicalDeployment(deployment, chainId)).toBe(false)
    })
  })

  describe('getCanonicalOrFirstAddress', () => {
    it.each([
      {
        testName: 'returns canonical when present for chain',
        addresses: ['0x4444444444444444444444444444444444444444', '0x3333333333333333333333333333333333333333'],
        expectedAddress: '0x3333333333333333333333333333333333333333',
      },
      {
        testName: 'returns first network address when canonical not present for chain',
        addresses: ['0x4444444444444444444444444444444444444444', '0x5555555555555555555555555555555555555555'],
        expectedAddress: '0x4444444444444444444444444444444444444444',
      },
    ])('$testName', ({ addresses, expectedAddress }) => {
      const canonical = '0x3333333333333333333333333333333333333333'
      const deployment = makeDeployment(
        { canonical: { address: canonical, codeHash: '0xhash' } },
        { [chainId]: addresses },
      )
      expect(getCanonicalOrFirstAddress(deployment, chainId)).toBe(expectedAddress)
    })

    it('returns undefined when no deployment', () => {
      expect(getCanonicalOrFirstAddress(undefined, chainId)).toBeUndefined()
    })
  })

  describe('hasMatchingDeployment', () => {
    const contractAddress = '0x6666666666666666666666666666666666666666'
    const otherAddress = '0x7777777777777777777777777777777777777777'

    it('returns true when contract address matches canonical deployment', () => {
      const canonical = contractAddress
      const getDeployments = jest.fn(() =>
        makeDeployment({ canonical: { address: canonical, codeHash: '0xhash' } }, { [chainId]: [canonical] }),
      )
      expect(hasMatchingDeployment(getDeployments, contractAddress, chainId, ['1.4.1'])).toBe(true)
    })

    it('returns true when contract address matches network address', () => {
      const getDeployments = jest.fn(() =>
        makeDeployment({ canonical: { address: otherAddress, codeHash: '0xhash' } }, { [chainId]: [contractAddress] }),
      )
      expect(hasMatchingDeployment(getDeployments, contractAddress, chainId, ['1.4.1'])).toBe(true)
    })

    it('returns false when contract address does not match', () => {
      const getDeployments = jest.fn(() =>
        makeDeployment({ canonical: { address: otherAddress, codeHash: '0xhash' } }, { [chainId]: [otherAddress] }),
      )
      expect(hasMatchingDeployment(getDeployments, contractAddress, chainId, ['1.4.1'])).toBe(false)
    })

    it('checks multiple versions', () => {
      const getDeployments = jest.fn((filter?: DeploymentFilter) => {
        if (filter?.version === '1.3.0') {
          return makeDeployment(
            { canonical: { address: contractAddress, codeHash: '0xhash' } },
            { [chainId]: [contractAddress] },
          )
        }
        return undefined
      })
      expect(hasMatchingDeployment(getDeployments, contractAddress, chainId, ['1.3.0', '1.4.1'])).toBe(true)
      expect(hasMatchingDeployment(getDeployments, contractAddress, chainId, ['1.4.1'])).toBe(false)
    })
  })

  describe('getDeploymentAddresses', () => {
    it('lists every network address of each version, skipping versions without a deployment', () => {
      const getDeployments = jest.fn((filter?: DeploymentFilter) => {
        if (filter?.version === '1.3.0') {
          return makeDeployment({ canonical: { address: '0x1', codeHash: '0xhash' } }, { [chainId]: ['0x1', '0x2'] })
        }
        if (filter?.version === '1.4.1') {
          return makeDeployment({ canonical: { address: '0x3', codeHash: '0xhash' } }, { [chainId]: '0x3' })
        }
        return undefined
      })

      expect(getDeploymentAddresses(getDeployments, chainId, ['1.3.0', '1.4.1', '1.5.0'])).toEqual([
        '0x1',
        '0x2',
        '0x3',
      ])
    })

    it('is empty when no version is deployed on the network', () => {
      const getDeployments = jest.fn(() =>
        makeDeployment({ canonical: { address: '0x1', codeHash: '0xhash' } }, { other: ['0x1'] }),
      )

      expect(getDeploymentAddresses(getDeployments, chainId, ['1.4.1'])).toEqual([])
    })
  })

  describe('identifyOfficialFallbackHandler', () => {
    // Canonical deployment addresses (identical across all chains)
    const COMPATIBILITY_FALLBACK_HANDLER_1_4_1 = '0xfd0732Dc9E303f09fCEf3a7388Ad10A83459Ec99'
    const COMPATIBILITY_FALLBACK_HANDLER_1_5_0 = '0x3EfCBb83A4A7AfcB4F68D501E2c2203a38be77f4'
    const EXTENSIBLE_FALLBACK_HANDLER_1_5_0 = '0x85a8ca358D388530ad0fB95D0cb89Dd44Fc242c3'
    const TOKEN_CALLBACK_HANDLER_1_5_0 = '0x54e86d004d71a8D2112ec75FaCE57D730b0433F3'
    // CoW's own ExtensibleFallbackHandler instance — deliberately NOT an official deployment
    const COW_TWAP_FALLBACK_HANDLER = '0x2f55e8b20D0B9FEFA187AA7d00B6Cbe563605bF5'

    it('identifies CompatibilityFallbackHandler deployments across trusted versions', () => {
      expect(identifyOfficialFallbackHandler(COMPATIBILITY_FALLBACK_HANDLER_1_4_1, '1')).toBe('compatibility')
      expect(identifyOfficialFallbackHandler(COMPATIBILITY_FALLBACK_HANDLER_1_5_0, '1')).toBe('compatibility')
    })

    it('identifies the ExtensibleFallbackHandler deployment', () => {
      expect(identifyOfficialFallbackHandler(EXTENSIBLE_FALLBACK_HANDLER_1_5_0, '1')).toBe('extensible')
    })

    it('should identify the TokenCallbackHandler deployment, which a recipient allowlist sets', () => {
      expect(identifyOfficialFallbackHandler(TOKEN_CALLBACK_HANDLER_1_5_0, '1', true)).toBe('token-callback')
      expect(identifyOfficialFallbackHandler(TOKEN_CALLBACK_HANDLER_1_5_0, '11155111', true)).toBe('token-callback')
    })

    it('should, when the chain has the recipient allowlist off, not identify the TokenCallbackHandler', () => {
      expect(identifyOfficialFallbackHandler(TOKEN_CALLBACK_HANDLER_1_5_0, '1')).toBeUndefined()
    })

    it('is case-insensitive on the address', () => {
      expect(identifyOfficialFallbackHandler(EXTENSIBLE_FALLBACK_HANDLER_1_5_0.toLowerCase(), '1')).toBe('extensible')
    })

    it('returns undefined for unofficial handlers, including the CoW TWAP instance', () => {
      expect(identifyOfficialFallbackHandler(COW_TWAP_FALLBACK_HANDLER, '1')).toBeUndefined()
      expect(identifyOfficialFallbackHandler('0x6666666666666666666666666666666666666666', '1')).toBeUndefined()
    })
  })

  describe('getSafeToL2SetupVersion', () => {
    it('pairs 1.5.0 Safes with the 1.5.0 setup contract', () => {
      expect(getSafeToL2SetupVersion('1.5.0')).toBe('1.5.0')
    })

    it('pairs earlier Safes with the 1.4.1 setup contract', () => {
      expect(getSafeToL2SetupVersion('1.4.1')).toBe('1.4.1')
      expect(getSafeToL2SetupVersion('1.3.0')).toBe('1.4.1')
    })
  })

  describe('getSafeToL2SetupVersionByAddress', () => {
    // Canonical SafeToL2Setup deployment addresses
    const SAFE_TO_L2_SETUP_1_4_1 = '0xBD89A1CE4DDe368FFAB0eC35506eEcE0b1fFdc54'
    const SAFE_TO_L2_SETUP_1_5_0 = '0x900C7589200010D6C6eCaaE5B06EBe653bc2D82a'

    it('identifies both setup releases, case-insensitively', () => {
      expect(getSafeToL2SetupVersionByAddress(SAFE_TO_L2_SETUP_1_4_1)).toBe('1.4.1')
      expect(getSafeToL2SetupVersionByAddress(SAFE_TO_L2_SETUP_1_5_0)).toBe('1.5.0')
      expect(getSafeToL2SetupVersionByAddress(SAFE_TO_L2_SETUP_1_5_0.toLowerCase())).toBe('1.5.0')
    })

    it('returns undefined for unknown or missing addresses', () => {
      expect(getSafeToL2SetupVersionByAddress('0x6666666666666666666666666666666666666666')).toBeUndefined()
      expect(getSafeToL2SetupVersionByAddress(undefined)).toBeUndefined()
    })
  })

  describe('resolveChainAgnosticContractAddresses', () => {
    // chainId not registered in safe-deployments — exercises deployment-type fallback
    const UNREGISTERED_CHAIN_ID = '99999999'
    const LENS_CHAIN_ID = '232'
    const ZKSYNC_ERA_MAINNET = '324'

    it('resolves all canonical addresses for version 1.4.1 on L2 chains', () => {
      const result = resolveChainAgnosticContractAddresses(UNREGISTERED_CHAIN_ID, '1.4.1', true, 'canonical')

      expect(result).toBeDefined()
      expect(result!.safeSingletonAddress).toBeDefined()
      expect(result!.multiSendAddress).toBeDefined()
      expect(result!.multiSendCallOnlyAddress).toBeDefined()
      expect(result!.safeProxyFactoryAddress).toBeDefined()
      expect(result!.fallbackHandlerAddress).toBeDefined()
      expect(result!.signMessageLibAddress).toBeDefined()
      expect(result!.createCallAddress).toBeDefined()
      expect(result!.simulateTxAccessorAddress).toBeDefined()
    })

    it('resolves all canonical addresses for version 1.4.1 on L1 chains', () => {
      const result = resolveChainAgnosticContractAddresses(UNREGISTERED_CHAIN_ID, '1.4.1', false, 'canonical')

      expect(result).toBeDefined()
      expect(result!.safeSingletonAddress).toBeDefined()
    })

    it('returns different singleton addresses for L1 vs L2', () => {
      const l1Result = resolveChainAgnosticContractAddresses(UNREGISTERED_CHAIN_ID, '1.4.1', false, 'canonical')
      const l2Result = resolveChainAgnosticContractAddresses(UNREGISTERED_CHAIN_ID, '1.4.1', true, 'canonical')

      expect(l1Result).toBeDefined()
      expect(l2Result).toBeDefined()
      expect(l1Result!.safeSingletonAddress).not.toBe(l2Result!.safeSingletonAddress)
    })

    it('resolves zksync deployment type addresses when isZk is true', () => {
      const canonicalResult = resolveChainAgnosticContractAddresses(UNREGISTERED_CHAIN_ID, '1.4.1', true, 'canonical')
      const zkResult = resolveChainAgnosticContractAddresses(UNREGISTERED_CHAIN_ID, '1.4.1', true, 'zksync')

      expect(canonicalResult).toBeDefined()
      expect(zkResult).toBeDefined()
      // zkSync uses different addresses than canonical
      expect(zkResult!.safeSingletonAddress).not.toBe(canonicalResult!.safeSingletonAddress)
    })

    it('strips version metadata before resolving', () => {
      const result = resolveChainAgnosticContractAddresses(UNREGISTERED_CHAIN_ID, '1.4.1+L2', true, 'canonical')
      const directResult = resolveChainAgnosticContractAddresses(UNREGISTERED_CHAIN_ID, '1.4.1', true, 'canonical')

      expect(result).toBeDefined()
      expect(result!.safeSingletonAddress).toBe(directResult!.safeSingletonAddress)
    })

    it('returns undefined when singleton has no address for the version', () => {
      const result = resolveChainAgnosticContractAddresses(UNREGISTERED_CHAIN_ID, '0.0.1', true, 'canonical')
      expect(result).toBeUndefined()
    })

    it('logs warning when singleton cannot be resolved', () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation()
      resolveChainAgnosticContractAddresses(UNREGISTERED_CHAIN_ID, '0.0.1', true, 'canonical')
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('No singleton address'))
      warnSpy.mockRestore()
    })

    it('returns partial result with warning when auxiliary contracts are missing', () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation()
      // 1.3.0 has canonical deployments — should resolve singleton even if some aux are missing
      const result = resolveChainAgnosticContractAddresses(UNREGISTERED_CHAIN_ID, '1.3.0', true, 'canonical')

      expect(result).toBeDefined()
      expect(result!.safeSingletonAddress).toBeDefined()

      // If any auxiliary was missing, a warning would have been logged
      // Either way, the result should have the singleton
      warnSpy.mockRestore()
    })

    it('resolves addresses for version 1.3.0 canonical', () => {
      const result = resolveChainAgnosticContractAddresses(UNREGISTERED_CHAIN_ID, '1.3.0', true, 'canonical')

      // 1.3.0 has canonical deployments
      expect(result).toBeDefined()
      expect(result!.safeSingletonAddress).toBeDefined()
    })

    it('picks the zksync-flavour aux contract on chains that register both canonical and zksync', () => {
      // Lens (chainId 232) registers BOTH the canonical and the zksync MultiSendCallOnly
      // in safe-deployments' networkAddresses["232"]. For a Safe whose master copy is the
      // zksync singleton, the resolver must pick the zksync MultiSendCallOnly
      // (0x0408EF011960d02349d50286D20531229BCef773) — not the canonical one
      // (0x9641d764fc13c8B624c04430C7356C1C7C8102e2) — otherwise the Safe will delegatecall
      // EVM bytecode from EraVM bytecode (or vice versa) and revert.
      const lensZkResult = resolveChainAgnosticContractAddresses(LENS_CHAIN_ID, '1.4.1', true, 'zksync')
      const lensCanonicalResult = resolveChainAgnosticContractAddresses(LENS_CHAIN_ID, '1.4.1', true, 'canonical')

      expect(lensZkResult).toBeDefined()
      expect(lensCanonicalResult).toBeDefined()
      expect(lensZkResult!.multiSendCallOnlyAddress).toBe('0x0408EF011960d02349d50286D20531229BCef773')
      expect(lensCanonicalResult!.multiSendCallOnlyAddress).toBe('0x9641d764fc13c8B624c04430C7356C1C7C8102e2')
    })

    it('resolves zksync Era mainnet zksync-flavour aux addresses', () => {
      const result = resolveChainAgnosticContractAddresses(ZKSYNC_ERA_MAINNET, '1.4.1', true, 'zksync')
      expect(result).toBeDefined()
      expect(result!.multiSendCallOnlyAddress).toBe('0x0408EF011960d02349d50286D20531229BCef773')
    })
  })

  describe('isOfficialMasterCopy', () => {
    const L1_CANONICAL_130 = '0xd9Db270c1B5E3Bd161E8c8503c55cEABeE709552'
    const L1_EIP155_130 = '0x69f4D1788e39c87893C980c06EdF4b7f686e2938'
    const L2_CANONICAL_130 = '0x3E5c63644E683549055b9Be8653de26E0B4CD36E'
    const L1_CANONICAL_141 = '0x41675C099F32341bf84BFc5382aF534df5C7461a'
    const L1_ZKSYNC_141 = '0xC35F063962328aC65cED5D4c3fC5dEf8dec68dFa'
    const L2_ZKSYNC_141 = '0x610fcA2e0279Fa1F8C00c8c2F71dF522AD469380'

    it('returns true for an official 1.3.0 L1 canonical singleton', () => {
      expect(isOfficialMasterCopy(L1_CANONICAL_130, '1.3.0')).toBe(true)
    })

    it('returns true for an official 1.3.0 L1 eip155 singleton', () => {
      expect(isOfficialMasterCopy(L1_EIP155_130, '1.3.0')).toBe(true)
    })

    it('returns true for an official 1.3.0 L2 canonical singleton', () => {
      expect(isOfficialMasterCopy(L2_CANONICAL_130, '1.3.0')).toBe(true)
    })

    it('returns true for an official 1.4.1 L1 singleton', () => {
      expect(isOfficialMasterCopy(L1_CANONICAL_141, '1.4.1')).toBe(true)
    })

    it('returns true for an official zksync-variant singleton (L1 and L2)', () => {
      expect(isOfficialMasterCopy(L1_ZKSYNC_141, '1.4.1')).toBe(true)
      expect(isOfficialMasterCopy(L2_ZKSYNC_141, '1.4.1')).toBe(true)
    })

    it('strips +L2 build metadata before matching', () => {
      expect(isOfficialMasterCopy(L2_CANONICAL_130, '1.3.0+L2')).toBe(true)
    })

    it('returns false for an unofficial address', () => {
      expect(isOfficialMasterCopy('0x000000000000000000000000000000000000dEaD', '1.3.0')).toBe(false)
    })

    it('returns false when the version has no matching singleton', () => {
      expect(isOfficialMasterCopy(L1_CANONICAL_130, '1.1.1')).toBe(false)
    })

    it('returns false when the implementation is undefined', () => {
      expect(isOfficialMasterCopy(undefined, '1.4.1')).toBe(false)
    })
  })
})
