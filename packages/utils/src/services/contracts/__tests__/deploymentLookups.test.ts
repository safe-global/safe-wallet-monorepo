import {
  getMultiSendCallOnlyDeployments,
  getSafeL2SingletonDeployments,
  getSafeSingletonDeployments,
} from '@safe-global/safe-deployments'
import { resolveMultiSendCallOnlyAddress } from '../deploymentLookups'

describe('resolveMultiSendCallOnlyAddress', () => {
  const POLYGON = '137'
  const SEPOLIA = '11155111'
  const GNOSIS = '100'
  const ZKSYNC_ERA = '324'
  const UNLISTED_CHAIN = '9999999'
  const UNKNOWN_MASTER_COPY = '0x000000000000000000000000000000000000dEaD'

  type Variant = 'canonical' | 'eip155' | 'zksync'

  const deploymentAddress = (
    getDeployments: typeof getSafeSingletonDeployments,
    version: string,
    variant: Variant,
  ): string => {
    const address = getDeployments({ version })?.deployments[variant]?.address
    if (!address) {
      throw new Error(`safe-deployments has no ${variant} address for ${version}`)
    }
    return address
  }

  const l1MasterCopy = (version: string, variant: Variant = 'canonical') =>
    deploymentAddress(getSafeSingletonDeployments, version, variant)
  const l2MasterCopy = (version: string, variant: Variant = 'canonical') =>
    deploymentAddress(getSafeL2SingletonDeployments, version, variant)
  const multiSendCallOnly = (version: string, variant: Variant = 'canonical') =>
    deploymentAddress(getMultiSendCallOnlyDeployments, version, variant)

  const firstListedMultiSendCallOnly130 = (chainId: string): string | undefined =>
    [getMultiSendCallOnlyDeployments({ version: '1.3.0' })?.networkAddresses[chainId] ?? []].flat()[0]

  it.each([
    ['1.3.0 canonical L2 master copy on Polygon', POLYGON, '1.3.0', l2MasterCopy('1.3.0')],
    ['1.3.0 eip155 L1 master copy on Sepolia', SEPOLIA, '1.3.0', l1MasterCopy('1.3.0', 'eip155')],
    ['1.3.0 zksync L2 master copy on zkSync Era', ZKSYNC_ERA, '1.3.0', l2MasterCopy('1.3.0', 'zksync')],
    ['1.1.1 master copy on Gnosis', GNOSIS, '1.1.1', l1MasterCopy('1.1.1')],
    ['1.2.0 master copy on Gnosis', GNOSIS, '1.2.0', l1MasterCopy('1.2.0')],
  ])('returns the first listed MultiSendCallOnly 1.3.0 for a %s', (_, chainId, safeVersion, implementation) => {
    const result = resolveMultiSendCallOnlyAddress({ chainId, safeVersion, implementation })

    expect(result).toBe(firstListedMultiSendCallOnly130(chainId))
  })

  it('returns the eip155 MultiSendCallOnly that Sepolia lists first for a canonical 1.3.0 master copy', () => {
    const result = resolveMultiSendCallOnlyAddress({
      chainId: SEPOLIA,
      safeVersion: '1.3.0',
      implementation: l1MasterCopy('1.3.0'),
    })

    expect(result).toBe(multiSendCallOnly('1.3.0', 'eip155'))
  })

  it('returns the canonical MultiSendCallOnly 1.3.0 for a canonical master copy on an EraVM chain', () => {
    const result = resolveMultiSendCallOnlyAddress({
      chainId: ZKSYNC_ERA,
      safeVersion: '1.3.0',
      implementation: l2MasterCopy('1.3.0'),
    })

    expect(result).toBe(multiSendCallOnly('1.3.0'))
  })

  it.each([POLYGON, UNLISTED_CHAIN])('returns the canonical MultiSendCallOnly 1.4.1 on chain %s', (chainId) => {
    const result = resolveMultiSendCallOnlyAddress({
      chainId,
      safeVersion: '1.4.1',
      implementation: l2MasterCopy('1.4.1'),
    })

    expect(result).toBe(multiSendCallOnly('1.4.1'))
  })

  it('returns the canonical MultiSendCallOnly 1.4.1 for a canonical master copy on zkSync Era', () => {
    const result = resolveMultiSendCallOnlyAddress({
      chainId: ZKSYNC_ERA,
      safeVersion: '1.4.1',
      implementation: l1MasterCopy('1.4.1'),
    })

    expect(result).toBe(multiSendCallOnly('1.4.1'))
  })

  it('returns the zksync MultiSendCallOnly 1.4.1 for a zksync master copy on zkSync Era', () => {
    const result = resolveMultiSendCallOnlyAddress({
      chainId: ZKSYNC_ERA,
      safeVersion: '1.4.1',
      implementation: l1MasterCopy('1.4.1', 'zksync'),
    })

    expect(result).toBe(multiSendCallOnly('1.4.1', 'zksync'))
  })

  it('returns the canonical MultiSendCallOnly 1.5.0 for a canonical 1.5.0 master copy', () => {
    const result = resolveMultiSendCallOnlyAddress({
      chainId: SEPOLIA,
      safeVersion: '1.5.0',
      implementation: l2MasterCopy('1.5.0'),
    })

    expect(result).toBe(multiSendCallOnly('1.5.0'))
  })

  it('ignores the +L2 build metadata of the version', () => {
    const result = resolveMultiSendCallOnlyAddress({
      chainId: POLYGON,
      safeVersion: '1.3.0+L2',
      implementation: l2MasterCopy('1.3.0'),
    })

    expect(result).toBe(firstListedMultiSendCallOnly130(POLYGON))
  })

  it('matches a master copy written in lowercase', () => {
    const result = resolveMultiSendCallOnlyAddress({
      chainId: POLYGON,
      safeVersion: '1.3.0',
      implementation: l2MasterCopy('1.3.0').toLowerCase(),
    })

    expect(result).toBe(firstListedMultiSendCallOnly130(POLYGON))
  })

  it.each(['1.3.0', '1.4.1', '1.5.0'])('returns undefined for an unknown %s master copy', (safeVersion) => {
    const result = resolveMultiSendCallOnlyAddress({
      chainId: SEPOLIA,
      safeVersion,
      implementation: UNKNOWN_MASTER_COPY,
    })

    expect(result).toBeUndefined()
  })

  it('returns undefined for a master copy of another Safe version', () => {
    const result = resolveMultiSendCallOnlyAddress({
      chainId: POLYGON,
      safeVersion: '1.4.1',
      implementation: l2MasterCopy('1.3.0'),
    })

    expect(result).toBeUndefined()
  })

  it('returns undefined for a known 1.3.0 master copy that is not listed for the chain', () => {
    const result = resolveMultiSendCallOnlyAddress({
      chainId: POLYGON,
      safeVersion: '1.3.0',
      implementation: l2MasterCopy('1.3.0', 'zksync'),
    })

    expect(result).toBeUndefined()
  })

  it('returns undefined for a 1.3.0 master copy on a chain that safe-deployments does not list', () => {
    const result = resolveMultiSendCallOnlyAddress({
      chainId: UNLISTED_CHAIN,
      safeVersion: '1.3.0',
      implementation: l1MasterCopy('1.3.0'),
    })

    expect(result).toBeUndefined()
  })
})
