import {
  getMultiSendCallOnlyDeployments,
  getSafeL2SingletonDeployments,
  getSafeSingletonDeployments,
} from '@safe-global/safe-deployments'
import { SafeProvider, getMultiSendCallOnlyContract } from '@safe-global/protocol-kit'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { toBeHex } from 'ethers'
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

describe('MultiSendCallOnly 1.3.0 on Base, which lists the eip155 address before the canonical one', () => {
  const BASE = '8453'
  const BASE_RPC_URL = 'https://base-rpc.test'
  const EIP155_MULTI_SEND_CALL_ONLY_130 = '0xA1dabEF33b3B82c7814B6D82A79e50F4AC44102B'
  const CANONICAL_L2_MASTER_COPY_130 = '0x3E5c63644E683549055b9Be8653de26E0B4CD36E'
  const EIP155_L2_MASTER_COPY_130 = '0xfb1bffC9d739B8D520DaF37dF666da4C687191EA'

  const baseRpc = setupServer(
    http.post(BASE_RPC_URL, async ({ request }) => {
      const { id, method } = (await request.json()) as { id: number; method: string }
      const result = method === 'eth_chainId' ? toBeHex(BigInt(BASE)) : '0x6080'
      return HttpResponse.json({ jsonrpc: '2.0', id, result })
    }),
  )

  beforeAll(() => baseRpc.listen({ onUnhandledRequest: 'error' }))
  afterAll(() => baseRpc.close())

  it('is the address that protocol-kit picks by default for a deployed Safe', async () => {
    const safeProvider = await SafeProvider.init({ provider: BASE_RPC_URL })

    const contract = await getMultiSendCallOnlyContract({ safeProvider, safeVersion: '1.3.0' })

    expect(contract.getAddress()).toBe(EIP155_MULTI_SEND_CALL_ONLY_130)
  })

  it.each([
    ['canonical', CANONICAL_L2_MASTER_COPY_130],
    ['eip155', EIP155_L2_MASTER_COPY_130],
  ])('is the address resolved for a %s 1.3.0 master copy', (_, implementation) => {
    const result = resolveMultiSendCallOnlyAddress({ chainId: BASE, safeVersion: '1.3.0', implementation })

    expect(result).toBe(EIP155_MULTI_SEND_CALL_ONLY_130)
  })
})
