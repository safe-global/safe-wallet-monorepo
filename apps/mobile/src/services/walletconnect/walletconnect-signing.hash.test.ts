import { TypedDataEncoder } from 'ethers'
import { calculateSafeTransactionHash } from '@safe-global/protocol-kit'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import type { Provider } from '@reown/appkit-common-react-native'
import {
  createMockSafeTx,
  ETHEREUM_CHAIN,
  generateChecksummedAddress,
  generateSignature,
  POLYGON_CHAIN,
} from '@safe-global/test'
import { signWithWalletConnect, stringifyTypedData } from './walletconnect-signing.service'
import { ReviewedTxMismatchError } from '../tx/signingBinding'

// Real ethers (the sibling suite mocks it): the serialized (numeric chainId) typed data must hash
// to the same digest as the original bigint domain, so the wallet signs the hash we computed.
describe('stringifyTypedData is hash-preserving', () => {
  const types = {
    SafeTx: [
      { name: 'to', type: 'address' },
      { name: 'value', type: 'uint256' },
    ],
  }
  const message = { to: '0x0000000000000000000000000000000000000001', value: '123456789012345678901234567890' }
  const verifyingContract = '0x9a1148b5D6a2D34CA46111379d0FD1352a0ade4a'

  it('serialized (numeric chainId) hashes identically to the original bigint domain', () => {
    const typedData = {
      domain: { chainId: BigInt(137), verifyingContract },
      types: { EIP712Domain: [], ...types },
      primaryType: 'SafeTx',
      message,
    }

    const parsed = JSON.parse(stringifyTypedData(typedData))
    expect(parsed.domain.chainId).toBe(137)

    const originalHash = TypedDataEncoder.hash(typedData.domain, types, message)
    const serializedHash = TypedDataEncoder.hash(parsed.domain, types, parsed.message)
    expect(serializedHash).toBe(originalHash)
  })
})

describe('signWithWalletConnect binds the signature to the reviewed chain', () => {
  const safeAddress = generateChecksummedAddress()
  const safeVersion = '1.3.0'
  const safeTx = createMockSafeTx()
  const reviewedOnEthereum = calculateSafeTransactionHash(
    safeAddress,
    safeTx.data,
    safeVersion,
    BigInt(ETHEREUM_CHAIN.chainId),
  )
  const provider = { request: jest.fn().mockResolvedValue(generateSignature()) } as unknown as Provider & {
    request: jest.Mock
  }

  const signOn = (chain: Chain) =>
    signWithWalletConnect({
      chain,
      activeSafe: { address: safeAddress, chainId: chain.chainId },
      txId: reviewedOnEthereum,
      expectedSafeTxHash: reviewedOnEthereum,
      signerAddress: generateChecksummedAddress(),
      safeVersion,
      provider,
      prebuiltSafeTx: safeTx,
    })

  beforeEach(() => {
    provider.request.mockClear()
  })

  it('asks the wallet to sign on the chain the transaction was reviewed on', async () => {
    const result = await signOn(ETHEREUM_CHAIN)

    expect(result.safeTransactionHash).toBe(reviewedOnEthereum)
    expect(provider.request).toHaveBeenCalledTimes(1)
  })

  it('does not ask the wallet to sign after the active chain was switched', async () => {
    const result = signOn(POLYGON_CHAIN)

    await expect(result).rejects.toThrow(ReviewedTxMismatchError)
    expect(provider.request).not.toHaveBeenCalled()
  })
})
