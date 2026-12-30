import { resolveScannedAddress } from './scannedAddress'

const VALID_ADDRESS = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'

describe('resolveScannedAddress', () => {
  it('recognises a bare checksummed address', () => {
    expect(resolveScannedAddress(VALID_ADDRESS)).toEqual({ address: VALID_ADDRESS, prefix: undefined })
  })

  it('recognises a prefixed address and keeps the prefix', () => {
    expect(resolveScannedAddress(`eth:${VALID_ADDRESS}`)).toEqual({ address: VALID_ADDRESS, prefix: 'eth' })
  })

  it('returns null for non-address values', () => {
    expect(resolveScannedAddress('https://example.com')).toBeNull()
    expect(resolveScannedAddress('wc:topic@2?relay-protocol=irn')).toBeNull()
  })

  it('recognises an EIP-681 address with a chain ID and checksums it', () => {
    expect(resolveScannedAddress(`ethereum:${VALID_ADDRESS.toLowerCase()}@100`)).toEqual({
      address: VALID_ADDRESS,
      chainId: '100',
    })
  })

  it('recognises an all-uppercase EIP-681 address and checksums it', () => {
    expect(resolveScannedAddress(`ethereum:0x${VALID_ADDRESS.slice(2).toUpperCase()}@1`)).toEqual({
      address: VALID_ADDRESS,
      chainId: '1',
    })
  })

  it('returns null for a mixed-case EIP-681 address with a wrong checksum', () => {
    const wrongChecksum = VALID_ADDRESS.replace('d8dA', 'd8Da')

    expect(resolveScannedAddress(`ethereum:${wrongChecksum}@1`)).toBeNull()
  })

  it('recognises an EIP-681 address without a chain ID as having no network', () => {
    expect(resolveScannedAddress(`ethereum:${VALID_ADDRESS}`)).toEqual({ address: VALID_ADDRESS, chainId: undefined })
  })

  it('recognises an EIP-681 pay- address', () => {
    expect(resolveScannedAddress(`ethereum:pay-${VALID_ADDRESS}@1`)).toEqual({ address: VALID_ADDRESS, chainId: '1' })
  })

  it('returns null for an EIP-681 address with a zero-padded chain ID', () => {
    expect(resolveScannedAddress(`ethereum:${VALID_ADDRESS}@01`)).toBeNull()
  })

  it('returns null for an EIP-681 function call', () => {
    expect(resolveScannedAddress(`ethereum:${VALID_ADDRESS}@1/transfer?address=${VALID_ADDRESS}`)).toBeNull()
  })
})
