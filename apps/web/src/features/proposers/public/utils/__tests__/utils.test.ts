import {
  addressIsNotSmartContract,
  encodeEIP1271Signature,
  usesV1DelegateEndpoint,
  signProposerDelegation,
  signProposerTypedDataForSafe,
} from '../utils'
import { faker } from '@faker-js/faker'
import { BrowserProvider, JsonRpcSigner, Wallet, getAddress, getBytes, makeError, verifyMessage } from 'ethers'
import { connectedWalletBuilder } from '@/tests/builders/wallet'
import type { JsonRpcProvider } from 'ethers'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { chainBuilder } from '@/tests/builders/chains'
import * as web3Utils from '@safe-global/utils/utils/web3'
import * as delegateUtils from '@safe-global/utils/services/delegates'

vi.mock('@/utils/wallets', () => ({
  isSmartContractWallet: vi.fn(),
  isEthSignWallet: vi.fn(),
}))

const { isSmartContractWallet, isEthSignWallet } = await import('@/utils/wallets')

describe('encodeEIP1271Signature', () => {
  const parentSafeAddress = getAddress(faker.finance.ethereumAddress())
  // A typical 65-byte ECDSA signature (r + s + v)
  const ownerSignature =
    '0x' +
    'a'.repeat(64) + // r (32 bytes)
    'b'.repeat(64) + // s (32 bytes)
    '1c' // v (1 byte = 28)

  it('should return a valid hex string', async () => {
    const result = await encodeEIP1271Signature(parentSafeAddress, ownerSignature)

    expect(result).toMatch(/^0x[0-9a-fA-F]+$/)
  })

  it('should contain the parent Safe address left-padded to 32 bytes in the r-value', async () => {
    const result = await encodeEIP1271Signature(parentSafeAddress, ownerSignature)

    // r is bytes 0-31 (hex chars 2-66, after "0x")
    const rValue = result.slice(2, 66)

    // parentSafeAddress is 20 bytes, left-padded with 12 zero bytes (24 hex chars)
    const expectedR = '0'.repeat(24) + parentSafeAddress.slice(2).toLowerCase()

    expect(rValue.toLowerCase()).toBe(expectedR.toLowerCase())
  })

  it('should have s-value of 65 (0x41) left-padded to 32 bytes', async () => {
    const result = await encodeEIP1271Signature(parentSafeAddress, ownerSignature)

    // s is bytes 32-63 (hex chars 66-130)
    const sValue = result.slice(66, 130)

    // 65 decimal = 0x41, left-padded to 32 bytes
    const expectedS = '0'.repeat(62) + '41'

    expect(sValue).toBe(expectedS)
  })

  it('should have v-value of 0x00 (contract signature type)', async () => {
    const result = await encodeEIP1271Signature(parentSafeAddress, ownerSignature)

    // v is byte 64 (hex chars 130-132)
    const vValue = result.slice(130, 132)

    expect(vValue).toBe('00')
  })

  it('should include length-prefixed owner signature in the dynamic data portion', async () => {
    const result = await encodeEIP1271Signature(parentSafeAddress, ownerSignature)

    // Dynamic data starts at byte 65 (hex char 132)
    const dynamicData = result.slice(132)

    // The dynamic data contains the length-prefixed owner signature
    // Length of ownerSignature = 65 bytes = 0x41
    const lengthHex = dynamicData.slice(0, 64)
    expect(parseInt(lengthHex, 16)).toBe(65) // 65 bytes for ECDSA signature

    // The actual signature data follows the length
    const sigData = dynamicData.slice(64, 64 + 130) // 65 bytes = 130 hex chars
    expect(sigData.toLowerCase()).toBe(ownerSignature.slice(2).toLowerCase())
  })

  it('should produce consistent output for the same inputs', async () => {
    const result1 = await encodeEIP1271Signature(parentSafeAddress, ownerSignature)
    const result2 = await encodeEIP1271Signature(parentSafeAddress, ownerSignature)

    expect(result1).toBe(result2)
  })

  it('should correctly encode multi-owner preparedSignature (2 concatenated 65-byte signatures)', async () => {
    // Two 65-byte signatures concatenated (as returned by preparedSignature for a 2/N Safe)
    const sig1 = 'a'.repeat(64) + 'b'.repeat(64) + '1b' // 65 bytes
    const sig2 = 'c'.repeat(64) + 'd'.repeat(64) + '1c' // 65 bytes
    const multiOwnerSignature = '0x' + sig1 + sig2 // 130 bytes total

    const result = await encodeEIP1271Signature(parentSafeAddress, multiOwnerSignature)

    expect(result).toMatch(/^0x[0-9a-fA-F]+$/)

    // r: parent Safe address
    const rValue = result.slice(2, 66)
    const expectedR = '0'.repeat(24) + parentSafeAddress.slice(2).toLowerCase()
    expect(rValue.toLowerCase()).toBe(expectedR.toLowerCase())

    // s: offset 65
    const sValue = result.slice(66, 130)
    expect(sValue).toBe('0'.repeat(62) + '41')

    // v: 0x00
    expect(result.slice(130, 132)).toBe('00')

    // Dynamic data: length should be 130 bytes (2 * 65)
    const dynamicData = result.slice(132)
    const lengthHex = dynamicData.slice(0, 64)
    expect(parseInt(lengthHex, 16)).toBe(130)

    // The actual multi-owner signature data
    const sigData = dynamicData.slice(64, 64 + 260) // 130 bytes = 260 hex chars
    expect(sigData.toLowerCase()).toBe((sig1 + sig2).toLowerCase())
  })

  it('should correctly encode multi-owner preparedSignature (3 concatenated 65-byte signatures)', async () => {
    // Three 65-byte signatures concatenated (as returned by preparedSignature for a 3/N Safe)
    const sig1 = '1'.repeat(130) // 65 bytes
    const sig2 = '2'.repeat(130) // 65 bytes
    const sig3 = '3'.repeat(130) // 65 bytes
    const multiOwnerSignature = '0x' + sig1 + sig2 + sig3 // 195 bytes total

    const result = await encodeEIP1271Signature(parentSafeAddress, multiOwnerSignature)

    // Dynamic data: length should be 195 bytes
    const dynamicData = result.slice(132)
    const lengthHex = dynamicData.slice(0, 64)
    expect(parseInt(lengthHex, 16)).toBe(195)

    // The actual multi-owner signature data
    const sigData = dynamicData.slice(64, 64 + 390) // 195 bytes = 390 hex chars
    expect(sigData.toLowerCase()).toBe((sig1 + sig2 + sig3).toLowerCase())
  })
})

const queueServiceChain = () =>
  chainBuilder()
    .with({ features: [FEATURES.QUEUE_SERVICE] })
    .build()
const transactionServiceChain = () => chainBuilder().with({ features: [] }).build()

const createSigner = () => new JsonRpcSigner(new BrowserProvider({ request: vi.fn() }), faker.finance.ethereumAddress())

describe('signProposerDelegation', () => {
  const wallet = connectedWalletBuilder().build()
  const proposerAddress = getAddress(faker.finance.ethereumAddress())
  const safeAddress = getAddress(faker.finance.ethereumAddress())
  const signatureRs = faker.string.hexadecimal({ length: 128, casing: 'lower' })

  const sign = (chain: ReturnType<typeof queueServiceChain>, signer: JsonRpcSigner, action: 'add' | 'delete' = 'add') =>
    signProposerDelegation({ chain, wallet, proposerAddress, safeAddress, action, signer })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('with a typed-data wallet', () => {
    beforeEach(() => {
      vi.mocked(isEthSignWallet).mockReturnValue(false)
    })

    it('signs the transaction service typed data through ethers on a chain without QUEUE_SERVICE', async () => {
      const chain = transactionServiceChain()
      const signer = createSigner()
      const signature = `${signatureRs}1b`
      vi.spyOn(web3Utils, 'signTypedData').mockResolvedValue(signature)
      const send = vi.spyOn(signer.provider, 'send')

      const result = await sign(chain, signer)

      expect(web3Utils.signTypedData).toHaveBeenCalledWith(
        signer,
        delegateUtils.getDelegateTypedData(chain, proposerAddress, safeAddress, 'add'),
      )
      expect(web3Utils.signTypedData).toHaveBeenCalledWith(
        signer,
        expect.objectContaining({ domain: expect.objectContaining({ name: 'Safe Transaction Service' }) }),
      )
      expect(send).not.toHaveBeenCalled()
      expect(result).toBe(signature)
    })

    it('signs the queue service typed data with raw eth_signTypedData_v4 on a chain with QUEUE_SERVICE', async () => {
      const chain = queueServiceChain()
      const signer = createSigner()
      vi.spyOn(web3Utils, 'signTypedData')
      const send = vi.spyOn(signer.provider, 'send').mockResolvedValue(`${signatureRs}00`)

      const result = await sign(chain, signer, 'delete')

      const typedData = delegateUtils.getDelegateTypedData(chain, proposerAddress, safeAddress, 'delete')
      expect(typedData.domain.name).toBe('Safe Queue Service')
      expect(send).toHaveBeenCalledWith('eth_signTypedData_v4', [
        signer.address.toLowerCase(),
        JSON.stringify(typedData),
      ])
      expect(web3Utils.signTypedData).not.toHaveBeenCalled()
      expect(result).toBe(`${signatureRs}1b`)
    })

    it('falls back to eth_signTypedData when the wallet does not support eth_signTypedData_v4', async () => {
      const chain = queueServiceChain()
      const signer = createSigner()
      const send = vi
        .spyOn(signer.provider, 'send')
        .mockRejectedValueOnce(makeError('unsupported operation', 'UNSUPPORTED_OPERATION'))
        .mockResolvedValueOnce(`${signatureRs}01`)

      const result = await sign(chain, signer)

      const typedData = delegateUtils.getDelegateTypedData(chain, proposerAddress, safeAddress, 'add')
      expect(send).toHaveBeenLastCalledWith('eth_signTypedData', [signer.address.toLowerCase(), typedData])
      expect(result).toBe(`${signatureRs}1c`)
    })

    it('does not fall back when the wallet rejects the signature request', async () => {
      const chain = queueServiceChain()
      const signer = createSigner()
      const rejection = makeError('user rejected action', 'ACTION_REJECTED')
      const send = vi.spyOn(signer.provider, 'send').mockRejectedValue(rejection)

      await expect(sign(chain, signer)).rejects.toBe(rejection)
      expect(send).toHaveBeenCalledTimes(1)
    })
  })

  describe('with a contract wallet', () => {
    const ownerSignatures = `0x${faker.string.hexadecimal({ length: 128, casing: 'lower', prefix: '' })}1c${faker.string.hexadecimal({ length: 128, casing: 'lower', prefix: '' })}1f`

    beforeEach(() => {
      vi.mocked(isEthSignWallet).mockReturnValue(false)
      vi.mocked(isSmartContractWallet).mockResolvedValue(true)
    })

    afterEach(() => {
      vi.mocked(isSmartContractWallet).mockReset()
    })

    it.each([
      ['queue service', queueServiceChain],
      ['transaction service', transactionServiceChain],
    ])(
      'returns the wallet signature unchanged inside a contract signature for the wallet on a %s chain',
      async (_, buildChain) => {
        const chain = buildChain()
        const signer = createSigner()
        const send = vi.spyOn(signer.provider, 'send').mockResolvedValue(ownerSignatures)

        const result = (await sign(chain, signer)).toLowerCase()

        const typedData = delegateUtils.normalizeDelegateTypedData(
          delegateUtils.getDelegateTypedData(chain, proposerAddress, safeAddress, 'add'),
        )
        expect(isSmartContractWallet).toHaveBeenCalledWith(chain.chainId, wallet.address)
        expect(send).toHaveBeenCalledWith('eth_signTypedData_v4', [
          signer.address.toLowerCase(),
          JSON.stringify(typedData),
        ])
        expect(result.slice(2, 66)).toBe(signer.address.slice(2).toLowerCase().padStart(64, '0'))
        expect(result.slice(130, 132)).toBe('00')
        expect(result.endsWith(ownerSignatures.slice(2))).toBe(true)
      },
    )
  })

  describe('with an eth_sign wallet', () => {
    const owner = new Wallet(faker.string.hexadecimal({ length: 64, casing: 'lower' }))

    const ownerSigner = () => {
      const signer = createSigner()
      Object.defineProperty(signer, 'address', { value: owner.address })
      vi.spyOn(signer, 'signMessage').mockImplementation((message) => owner.signMessage(message))
      return signer
    }

    beforeEach(() => {
      vi.mocked(isEthSignWallet).mockReturnValue(true)
    })

    it('eth_signs the queue service delegate hash so it recovers to the signer, with v shifted by 4', async () => {
      const chain = queueServiceChain()

      const signature = await sign(chain, ownerSigner())

      const hash = delegateUtils.hashDelegateTypedData(
        delegateUtils.getDelegateTypedData(chain, proposerAddress, safeAddress, 'add'),
      )
      const v = parseInt(signature.slice(-2), 16)
      expect([31, 32]).toContain(v)
      expect(verifyMessage(getBytes(hash), `${signature.slice(0, -2)}${(v - 4).toString(16)}`)).toBe(owner.address)
    })

    it('signs the v1 proposer message on a chain without QUEUE_SERVICE', async () => {
      const signer = ownerSigner()

      await sign(transactionServiceChain(), signer)

      expect(signer.signMessage).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`^${proposerAddress}\\d+$`)))
    })
  })
})

describe('usesV1DelegateEndpoint', () => {
  const wallet = connectedWalletBuilder().build()

  it('keeps eth_sign wallets on the v1 endpoints only where there is no queue service', () => {
    vi.mocked(isEthSignWallet).mockReturnValue(true)
    expect(usesV1DelegateEndpoint(transactionServiceChain(), wallet)).toBe(true)
    expect(usesV1DelegateEndpoint(queueServiceChain(), wallet)).toBe(false)

    vi.mocked(isEthSignWallet).mockReturnValue(false)
    expect(usesV1DelegateEndpoint(transactionServiceChain(), wallet)).toBe(false)
  })
})

describe('signProposerTypedDataForSafe', () => {
  const mockProposerAddress = getAddress(faker.finance.ethereumAddress())
  const mockParentSafeAddress = getAddress(faker.finance.ethereumAddress())
  const mockSafeAddress = getAddress(faker.finance.ethereumAddress())
  const mockSignature = '0x' + 'ab'.repeat(65)
  const mockDelegateHash = '0x' + 'dd'.repeat(32)
  const mockSigner = {} as JsonRpcSigner

  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe.each([
    { service: 'queue service', createChain: queueServiceChain },
    { service: 'transaction service', createChain: transactionServiceChain },
  ])('on a $service chain', ({ createChain }) => {
    it('should hash the delegate typed data and sign the SafeMessage-wrapped hash', async () => {
      const chain = createChain()
      vi.spyOn(delegateUtils, 'hashDelegateTypedData').mockReturnValue(mockDelegateHash)
      vi.spyOn(web3Utils, 'signTypedData').mockResolvedValue(mockSignature)

      const result = await signProposerTypedDataForSafe(
        chain,
        mockProposerAddress,
        mockParentSafeAddress,
        mockSafeAddress,
        'add',
        mockSigner,
      )

      // Should hash the delegate typed data first
      expect(delegateUtils.hashDelegateTypedData).toHaveBeenCalledWith(
        delegateUtils.getDelegateTypedData(chain, mockProposerAddress, mockSafeAddress, 'add'),
      )

      // Should sign the SafeMessage typed data (not the raw delegate typed data)
      expect(web3Utils.signTypedData).toHaveBeenCalledWith(
        mockSigner,
        expect.objectContaining({
          domain: {
            verifyingContract: mockParentSafeAddress,
            chainId: Number(chain.chainId),
          },
          types: {
            SafeMessage: [{ type: 'bytes', name: 'message' }],
          },
          message: {
            message: mockDelegateHash,
          },
          primaryType: 'SafeMessage',
        }),
      )

      expect(result).toBe(mockSignature)
    })

    it('wraps the hash of the delegate typed data for the chain', async () => {
      const chain = createChain()
      vi.spyOn(web3Utils, 'signTypedData').mockResolvedValue(mockSignature)

      await signProposerTypedDataForSafe(
        chain,
        mockProposerAddress,
        mockParentSafeAddress,
        mockSafeAddress,
        'delete',
        mockSigner,
      )

      const expectedHash = delegateUtils.hashDelegateTypedData(
        delegateUtils.getDelegateTypedData(chain, mockProposerAddress, mockSafeAddress, 'delete'),
      )
      expect(web3Utils.signTypedData).toHaveBeenCalledWith(
        mockSigner,
        expect.objectContaining({ message: { message: expectedHash } }),
      )
    })
  })

  it('should use the correct parent Safe address in the domain', async () => {
    const specificParentSafe = getAddress(faker.finance.ethereumAddress())
    vi.spyOn(delegateUtils, 'hashDelegateTypedData').mockReturnValue(mockDelegateHash)
    vi.spyOn(web3Utils, 'signTypedData').mockResolvedValue(mockSignature)

    await signProposerTypedDataForSafe(
      queueServiceChain(),
      mockProposerAddress,
      specificParentSafe,
      mockSafeAddress,
      'add',
      mockSigner,
    )

    expect(web3Utils.signTypedData).toHaveBeenCalledWith(
      mockSigner,
      expect.objectContaining({
        domain: expect.objectContaining({
          verifyingContract: specificParentSafe,
        }),
      }),
    )
  })

  it('should use the correct chainId in the domain', async () => {
    const chain = transactionServiceChain()
    vi.spyOn(delegateUtils, 'hashDelegateTypedData').mockReturnValue(mockDelegateHash)
    vi.spyOn(web3Utils, 'signTypedData').mockResolvedValue(mockSignature)

    await signProposerTypedDataForSafe(
      chain,
      mockProposerAddress,
      mockParentSafeAddress,
      mockSafeAddress,
      'add',
      mockSigner,
    )

    expect(web3Utils.signTypedData).toHaveBeenCalledWith(
      mockSigner,
      expect.objectContaining({
        domain: expect.objectContaining({
          chainId: Number(chain.chainId),
        }),
      }),
    )
  })
})

describe('addressIsNotSmartContract', () => {
  const message = 'Cannot add a smart contract account as proposer'
  const chainId = '1'

  beforeEach(() => {
    vi.mocked(isSmartContractWallet).mockReset()
  })

  it('returns the message for a smart contract address', async () => {
    vi.mocked(isSmartContractWallet).mockResolvedValue(true)
    const address = getAddress(faker.finance.ethereumAddress())

    await expect(addressIsNotSmartContract(chainId, message)(address)).resolves.toBe(message)
    expect(isSmartContractWallet).toHaveBeenCalledWith(chainId, address, undefined)
  })

  it('checks the code through the given provider', async () => {
    vi.mocked(isSmartContractWallet).mockResolvedValue(false)
    const provider = {} as JsonRpcProvider
    const address = getAddress(faker.finance.ethereumAddress())

    await addressIsNotSmartContract(chainId, message, provider)(address)

    expect(isSmartContractWallet).toHaveBeenCalledWith(chainId, address, provider)
  })

  it('returns undefined for an EOA', async () => {
    vi.mocked(isSmartContractWallet).mockResolvedValue(false)
    const address = getAddress(faker.finance.ethereumAddress())

    await expect(addressIsNotSmartContract(chainId, message)(address)).resolves.toBeUndefined()
  })

  it('returns undefined when the contract check fails', async () => {
    vi.mocked(isSmartContractWallet).mockRejectedValue(new Error('Provider not found'))
    const address = getAddress(faker.finance.ethereumAddress())

    await expect(addressIsNotSmartContract(chainId, message)(address)).resolves.toBeUndefined()
  })
})
