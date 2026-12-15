import { checksumAddress, parsePrefixedAddress } from '@safe-global/utils/utils/addresses'
import { isValidAddress } from '@safe-global/utils/utils/validation'

export type ScannedAddress = { address: string; prefix?: string; chainId?: string }

// Shared error copy for the address-only scanners (Send, import-account). The WalletConnect scanner
// uses its own "Unrecognised QR code" message since it also accepts wc: URIs.
export const INVALID_ADDRESS_MESSAGE = 'Not a valid address'

// Plain EIP-681 address form only; often single-case, so only a mixed-case address is checksum-checked.
const EIP681_ADDRESS = /^ethereum:(?:pay-)?(0x[0-9a-f]{40})(?:@([1-9]\d*))?$/i

const resolveEip681Address = (raw: string): ScannedAddress | null => {
  const match = raw.match(EIP681_ADDRESS)
  if (!match) {
    return null
  }
  const [, rawAddress, chainId] = match
  const hex = rawAddress.slice(2)
  const hasNoChecksum = hex === hex.toLowerCase() || hex === hex.toUpperCase()
  const address = hasNoChecksum ? checksumAddress(rawAddress) : rawAddress
  return isValidAddress(address) ? { address, chainId } : null
}

// Recognises bare, EIP-3770 and plain EIP-681 addresses; null otherwise so callers can fall back.
export const resolveScannedAddress = (raw: string): ScannedAddress | null => {
  const eip681 = resolveEip681Address(raw)
  if (eip681) {
    return eip681
  }
  const { address, prefix } = parsePrefixedAddress(raw)
  return isValidAddress(address) ? { address, prefix } : null
}
